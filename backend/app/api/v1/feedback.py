import re
from typing import Literal

from fastapi import APIRouter, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.dependencies import CacheDep, DbSessionDep, SettingsDep
from app.core.exceptions import AppError
from app.repositories.feedback_repo import FeedbackRepository

router = APIRouter(prefix="/feedback", tags=["feedback"])

FeedbackCategory = Literal[
    "ocr_accuracy",
    "arithmetic_verification",
    "duplicate_detection",
    "transaction_reconciliation",
    "export_or_privacy",
    "ui_ux",
    "other",
]

CARD_LIKE_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")


class FeedbackCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rating: int = Field(ge=1, le=5)
    category: FeedbackCategory
    comment: str | None = Field(default=None, max_length=1000)
    consent_acknowledged: bool = True

    @field_validator("comment")
    @classmethod
    def sanitize_comment(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if CARD_LIKE_RE.search(cleaned):
            raise ValueError(
                "Please omit payment card numbers or sensitive numeric sequences from comments."
            )
        return cleaned


class FeedbackCreateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: int
    status: str
    rating: int
    category: str


class FeedbackItemOut(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: int
    rating: int
    category: str
    comment: str | None
    app_version: str
    created_at: str


class FeedbackSummaryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    total_count: int
    mean_rating: float | None
    by_category: dict[str, int]
    items: list[FeedbackItemOut]


@router.post("", response_model=FeedbackCreateResponse, status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    payload: FeedbackCreateRequest,
    request: Request,
    session: DbSessionDep,
    cache: CacheDep,
    settings: SettingsDep,
) -> FeedbackCreateResponse:
    """Submit anonymous product feedback without storing PII or document payloads."""
    client_host = request.client.host if request.client else "anonymous"
    rl = await cache.check_rate_limit(
        f"feedback:{client_host}", max_requests=max(5, settings.rate_limit_rpm // 2)
    )
    if not rl.allowed:
        raise AppError(
            code="RATE_LIMIT_EXCEEDED",
            message=f"Rate limit exceeded. Retry in {rl.reset_after_seconds} seconds.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            retryable=True,
        )

    repo = FeedbackRepository(session)
    record = await repo.create(
        rating=payload.rating,
        category=payload.category,
        comment=payload.comment,
        app_version=settings.app_version,
        consent_acknowledged=payload.consent_acknowledged,
    )
    await cache.invalidate_prefix("feedback:")
    return FeedbackCreateResponse(
        id=record.id,
        status="recorded",
        rating=record.rating,
        category=record.category,
    )


@router.get("/summary", response_model=FeedbackSummaryResponse)
async def feedback_summary(
    session: DbSessionDep,
    cache: CacheDep,
    settings: SettingsDep,
    limit: int = 10,
    offset: int = 0,
) -> FeedbackSummaryResponse:
    """Return aggregate ratings and anonymized feedback history."""
    safe_limit = min(max(1, limit), 50)
    safe_offset = max(0, offset)
    repo = FeedbackRepository(session)

    async def _load() -> dict[str, object]:
        return await repo.get_summary(limit=safe_limit, offset=safe_offset)

    data, _ = await cache.get_or_set_json(
        f"feedback:summary:{safe_limit}:{safe_offset}",
        _load,
        ttl_seconds=min(30, settings.cache_ttl_seconds),
    )
    return FeedbackSummaryResponse.model_validate(data)
