"""
Typed Agentic Document Verification Workflow using LangGraph.
Strictly separates deterministic integer verification & quality routing from LLM/generative nodes.
"""

from __future__ import annotations

from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph


class AuditWorkflowState(TypedDict):
    document_id: str
    ocr_confidence: float
    laplacian_sharpness: float
    subtotal_minor_units: int | None
    tax_minor_units: int
    total_minor_units: int | None
    discrepancy_minor_units: int | None
    retries: int
    route_trace: list[str]
    needs_human_review: bool
    decision_summary: str


def _quality_gate_node(state: AuditWorkflowState) -> AuditWorkflowState:
    trace = [*state["route_trace"], "quality_gate"]
    retries = state["retries"]
    if state["laplacian_sharpness"] < 60.0 and retries < 1:
        # Bounded single retry flag requesting preprocessed OCR pass
        return {**state, "retries": retries + 1, "route_trace": [*trace, "retry_cv_preprocess"]}
    return {**state, "route_trace": trace}


def _deterministic_audit_node(state: AuditWorkflowState) -> AuditWorkflowState:
    trace = [*state["route_trace"], "deterministic_audit"]
    sub = state["subtotal_minor_units"]
    tot = state["total_minor_units"]
    if sub is None or tot is None:
        return {
            **state,
            "discrepancy_minor_units": None,
            "needs_human_review": True,
            "decision_summary": "Insufficient extracted fields for arithmetic verification.",
            "route_trace": trace,
        }
    expected = sub + state["tax_minor_units"]
    delta = tot - expected
    return {
        **state,
        "discrepancy_minor_units": delta,
        "route_trace": trace,
    }


def _review_router(state: AuditWorkflowState) -> Literal["human_checkpoint", "auto_ready"]:
    if (
        state["discrepancy_minor_units"] is None
        or abs(state["discrepancy_minor_units"]) > 1
        or state["ocr_confidence"] < 0.75
    ):
        return "human_checkpoint"
    return "auto_ready"


def _human_checkpoint_node(state: AuditWorkflowState) -> AuditWorkflowState:
    return {
        **state,
        "needs_human_review": True,
        "decision_summary": "Routed to human-in-the-loop review due to discrepancy or low confidence.",
        "route_trace": [*state["route_trace"], "human_checkpoint"],
    }


def _auto_ready_node(state: AuditWorkflowState) -> AuditWorkflowState:
    return {
        **state,
        "needs_human_review": False,
        "decision_summary": "Arithmetic balanced with high OCR reliability; ready for export.",
        "route_trace": [*state["route_trace"], "auto_ready"],
    }


def build_audit_workflow():  # type: ignore[no-untyped-def]
    graph = StateGraph(AuditWorkflowState)
    graph.add_node("quality_gate", _quality_gate_node)
    graph.add_node("deterministic_audit", _deterministic_audit_node)
    graph.add_node("human_checkpoint", _human_checkpoint_node)
    graph.add_node("auto_ready", _auto_ready_node)

    graph.add_edge(START, "quality_gate")
    graph.add_edge("quality_gate", "deterministic_audit")
    graph.add_conditional_edges(
        "deterministic_audit",
        _review_router,
        {"human_checkpoint": "human_checkpoint", "auto_ready": "auto_ready"},
    )
    graph.add_edge("human_checkpoint", END)
    graph.add_edge("auto_ready", END)
    return graph.compile()
