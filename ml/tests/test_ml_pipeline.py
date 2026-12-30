from pathlib import Path

import numpy as np

from agents.audit_workflow import build_audit_workflow
from datasets.receipt_corpus import build_benchmark_corpus
from rag.qa_engine import RetrievalChunk, retrieve_top_k_chunks
from registry.drift_monitor import evaluate_batch_drift
from training.train_calibration import train_and_evaluate_classical_models
from training.train_cnn import train_and_export_cnn


def test_leakage_free_split_and_ml_calibration_pipeline(tmp_path: Path) -> None:
    df, manifest = build_benchmark_corpus(tmp_path / "corpus", num_merchants=18, samples_per_merchant=6)
    assert manifest["total_documents"] == 108

    # Ensure zero merchant_template_id overlap across train/val/test
    train_merchants = set(df[df["split"] == "train"]["merchant_template_id"])
    val_merchants = set(df[df["split"] == "val"]["merchant_template_id"])
    test_merchants = set(df[df["split"] == "test"]["merchant_template_id"])
    assert train_merchants.isdisjoint(val_merchants)
    assert train_merchants.isdisjoint(test_merchants)
    assert val_merchants.isdisjoint(test_merchants)

    out = train_and_evaluate_classical_models(df, tmp_path / "artifacts")
    assert len(out["experiments"]) == 8
    cal = next(e for e in out["experiments"] if e["model_type"] == "calibrated_hgb_sigmoid")
    assert 0.0 <= cal["brier_score"] <= 0.35
    assert (tmp_path / "artifacts" / "calibrated_reliability.pkl").exists()

    cnn_res = train_and_export_cnn(df, tmp_path / "artifacts", epochs=2)
    assert (tmp_path / "artifacts" / "tiny_quality_cnn.onnx").exists()
    assert cnn_res["max_pytorch_onnx_diff"] < 1e-4


def test_drift_monitor_detects_shift() -> None:
    rng = np.random.default_rng(42)
    base = {"laplacian_sharpness": rng.normal(200.0, 25.0, 300)}
    same = {"laplacian_sharpness": rng.normal(200.0, 25.0, 300)}
    shifted = {"laplacian_sharpness": rng.normal(90.0, 25.0, 300)}

    assert evaluate_batch_drift(base, same)["overall_status"] == "stable"
    assert evaluate_batch_drift(base, shifted)["overall_status"] == "retrain_recommended"


def test_rag_top_k_retrieval_and_langgraph_hitl_workflow() -> None:
    chunks = [
        RetrievalChunk("c1", "cafe.png", "Summary", "Harbor Roasters oat cortado $14.58"),
        RetrievalChunk("c2", "hw.png", "Summary", "Northstar Hardware hex driver $129.38"),
    ]
    hits = retrieve_top_k_chunks("hex driver Northstar", chunks, k=1)
    assert len(hits) == 1
    assert hits[0][1].document_name == "hw.png"

    wf = build_audit_workflow()
    balanced = wf.invoke(
        {
            "document_id": "d1",
            "ocr_confidence": 0.94,
            "laplacian_sharpness": 180.0,
            "subtotal_minor_units": 1000,
            "tax_minor_units": 100,
            "total_minor_units": 1100,
            "discrepancy_minor_units": None,
            "retries": 0,
            "route_trace": [],
            "needs_human_review": True,
            "decision_summary": "",
        }
    )
    assert balanced["needs_human_review"] is False
    assert "auto_ready" in balanced["route_trace"]

    flagged = wf.invoke(
        {
            "document_id": "d2",
            "ocr_confidence": 0.92,
            "laplacian_sharpness": 45.0,
            "subtotal_minor_units": 1000,
            "tax_minor_units": 100,
            "total_minor_units": 1350,
            "discrepancy_minor_units": None,
            "retries": 0,
            "route_trace": [],
            "needs_human_review": False,
            "decision_summary": "",
        }
    )
    assert flagged["needs_human_review"] is True
    assert flagged["discrepancy_minor_units"] == 250
    assert "retry_cv_preprocess" in flagged["route_trace"]
    assert "human_checkpoint" in flagged["route_trace"]
