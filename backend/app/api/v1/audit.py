from typing import Literal

from fastapi import APIRouter, Request, status
from pydantic import BaseModel, ConfigDict, Field

from app.core.dependencies import CacheDep, SettingsDep
from app.core.exceptions import AppError

router = APIRouter(prefix="/audit", tags=["audit"])


class LineItemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(min_length=1, max_length=256)
    quantity: int = Field(gt=0)
    unit_price_minor_units: int | None = None
    total_minor_units: int | None = None


class VerifyDocumentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    currency: Literal["USD", "INR", "EUR", "GBP", "JPY", "CAD", "AUD", "BHD"] = "USD"
    subtotal_minor_units: int | None = None
    discount_minor_units: int | None = 0
    tax_minor_units: int | None = 0
    additional_charges_minor_units: int | None = 0
    total_minor_units: int | None = None
    tax_mode: Literal["auto", "exclusive", "inclusive"] = "auto"
    rounding_tolerance_minor_units: int = Field(default=1, ge=0, le=100)
    line_items: list[LineItemIn] = Field(default_factory=list, max_length=500)


class VerifyDocumentResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["balanced", "discrepancy", "insufficient_data"]
    resolved_tax_mode: Literal["exclusive", "inclusive"]
    expected_total_minor_units: int | None
    actual_total_minor_units: int | None
    discrepancy_minor_units: int | None
    explanation: str
    disclaimer: str


@router.post("/verify", response_model=VerifyDocumentResponse)
async def verify_document_arithmetic(
    payload: VerifyDocumentRequest,
    request: Request,
    cache: CacheDep,
    settings: SettingsDep,
) -> VerifyDocumentResponse:
    """
    Stateless exact integer minor-unit arithmetic audit for optional Mode B API clients.
    Never logs or persists financial payloads.
    """
    client_host = request.client.host if request.client else "anonymous"
    rl = await cache.check_rate_limit(f"audit:{client_host}", max_requests=settings.rate_limit_rpm)
    if not rl.allowed:
        raise AppError(
            code="RATE_LIMIT_EXCEEDED",
            message=f"Rate limit exceeded. Retry in {rl.reset_after_seconds} seconds.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            retryable=True,
        )

    line_totals = [
        item.total_minor_units
        for item in payload.line_items
        if item.total_minor_units is not None
    ]
    base_subtotal = payload.subtotal_minor_units
    if base_subtotal is None and payload.line_items and len(line_totals) == len(payload.line_items):
        base_subtotal = sum(line_totals)

    disclaimer = (
        "Arithmetic checks assist document review and never certify legal validity, "
        "tax compliance, or document authenticity."
    )

    if base_subtotal is None or payload.total_minor_units is None:
        return VerifyDocumentResponse(
            status="insufficient_data",
            resolved_tax_mode="inclusive" if payload.tax_mode == "inclusive" else "exclusive",
            expected_total_minor_units=None,
            actual_total_minor_units=payload.total_minor_units,
            discrepancy_minor_units=None,
            explanation="Insufficient extracted fields to verify arithmetic safely.",
            disclaimer=disclaimer,
        )

    discount = abs(payload.discount_minor_units or 0)
    is_refund = payload.total_minor_units < 0 or base_subtotal < 0
    signed_discount = -discount if is_refund else discount
    tax = payload.tax_minor_units or 0
    charges = payload.additional_charges_minor_units or 0

    excl_expected = base_subtotal - signed_discount + tax + charges
    incl_expected = base_subtotal - signed_discount + charges

    tol = payload.rounding_tolerance_minor_units
    if payload.tax_mode == "auto":
        incl_ok = abs(payload.total_minor_units - incl_expected) <= tol
        excl_bad = abs(payload.total_minor_units - excl_expected) > tol
        if tax != 0 and incl_ok and excl_bad:
            resolved_mode: Literal["exclusive", "inclusive"] = "inclusive"
        else:
            resolved_mode = "exclusive"
    else:
        resolved_mode = payload.tax_mode

    expected = incl_expected if resolved_mode == "inclusive" else excl_expected
    delta = payload.total_minor_units - expected
    balanced = abs(delta) <= tol

    return VerifyDocumentResponse(
        status="balanced" if balanced else "discrepancy",
        resolved_tax_mode=resolved_mode,
        expected_total_minor_units=expected,
        actual_total_minor_units=payload.total_minor_units,
        discrepancy_minor_units=delta,
        explanation=(
            "Totals balance cleanly."
            if balanced
            else (
                f"Discrepancy of {delta} minor units ({payload.currency}) between "
                f"calculated total ({expected}) and document total ({payload.total_minor_units})."
            )
        ),
        disclaimer=disclaimer,
    )
