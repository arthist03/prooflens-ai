from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import FeedbackRecord


class FeedbackRepository:
    """Parameterized async repository for anonymous user feedback."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        *,
        rating: int,
        category: str,
        comment: str | None,
        app_version: str,
        consent_acknowledged: bool,
    ) -> FeedbackRecord:
        record = FeedbackRecord(
            rating=rating,
            category=category,
            comment=comment,
            app_version=app_version,
            consent_acknowledged=consent_acknowledged,
            created_at=datetime.now(timezone.utc),
        )
        self._session.add(record)
        await self._session.flush()
        return record

    async def get_summary(self, limit: int = 10, offset: int = 0) -> dict[str, Any]:
        agg_stmt = select(
            func.count(FeedbackRecord.id),
            func.avg(FeedbackRecord.rating),
        )
        agg_row = (await self._session.execute(agg_stmt)).one()
        total_count = int(agg_row[0] or 0)
        mean_rating = round(float(agg_row[1]), 2) if agg_row[1] is not None else None

        cat_stmt = select(FeedbackRecord.category, func.count(FeedbackRecord.id)).group_by(
            FeedbackRecord.category
        )
        cat_rows = (await self._session.execute(cat_stmt)).all()
        by_category = {str(cat): int(cnt) for cat, cnt in cat_rows}

        recent_stmt = (
            select(FeedbackRecord)
            .order_by(FeedbackRecord.created_at.desc(), FeedbackRecord.id.desc())
            .offset(offset)
            .limit(limit)
        )
        recent_rows = (await self._session.execute(recent_stmt)).scalars().all()

        return {
            "total_count": total_count,
            "mean_rating": mean_rating,
            "by_category": by_category,
            "items": [
                {
                    "id": item.id,
                    "rating": item.rating,
                    "category": item.category,
                    "comment": item.comment,
                    "app_version": item.app_version,
                    "created_at": item.created_at.isoformat(),
                }
                for item in recent_rows
            ],
        }
