from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.entities import (
    EvaluationMetricRecord,
    EvaluationRunRecord,
    ModelVersionRecord,
    ProcessingJobRecord,
)


class BenchmarkRepository:
    """Async repository for evaluation runs, metrics, model registry, and retention cleanup."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def upsert_model_version(
        self,
        *,
        name: str,
        version: str,
        task: str,
        artifact_path: str,
        summary_json: str,
        is_active: bool = True,
    ) -> ModelVersionRecord:
        stmt = select(ModelVersionRecord).where(
            ModelVersionRecord.name == name,
            ModelVersionRecord.version == version,
        )
        existing = (await self._session.execute(stmt)).scalar_one_or_none()
        if existing is not None:
            existing.task = task
            existing.artifact_path = artifact_path
            existing.summary_json = summary_json
            existing.is_active = is_active
            await self._session.flush()
            return existing

        rec = ModelVersionRecord(
            name=name,
            version=version,
            task=task,
            artifact_path=artifact_path,
            summary_json=summary_json,
            is_active=is_active,
        )
        self._session.add(rec)
        await self._session.flush()
        return rec

    async def list_models(self, limit: int = 20, offset: int = 0) -> dict[str, Any]:
        count_stmt = select(func.count(ModelVersionRecord.id))
        total = int((await self._session.execute(count_stmt)).scalar_one())
        stmt = (
            select(ModelVersionRecord)
            .order_by(ModelVersionRecord.created_at.desc(), ModelVersionRecord.id.desc())
            .offset(offset)
            .limit(limit)
        )
        rows = (await self._session.execute(stmt)).scalars().all()
        return {
            "total": total,
            "items": [
                {
                    "id": m.id,
                    "name": m.name,
                    "version": m.version,
                    "task": m.task,
                    "artifact_path": m.artifact_path,
                    "summary_json": m.summary_json,
                    "is_active": m.is_active,
                    "created_at": m.created_at.isoformat(),
                }
                for m in rows
            ],
        }

    async def create_evaluation_run(
        self,
        *,
        run_key: str,
        dataset_version: str,
        pipeline_name: str,
        metrics: list[tuple[str, Decimal, str]],
        model_version_id: int | None = None,
        notes: str | None = None,
    ) -> EvaluationRunRecord:
        run = EvaluationRunRecord(
            run_key=run_key,
            dataset_version=dataset_version,
            pipeline_name=pipeline_name,
            model_version_id=model_version_id,
            status="completed",
            notes=notes,
        )
        for name, val, unit in metrics:
            run.metrics.append(
                EvaluationMetricRecord(metric_name=name, metric_value=val, unit=unit)
            )
        self._session.add(run)
        await self._session.flush()
        return run

    async def list_evaluation_runs(self, limit: int = 20, offset: int = 0) -> dict[str, Any]:
        count_stmt = select(func.count(EvaluationRunRecord.id))
        total = int((await self._session.execute(count_stmt)).scalar_one())
        # Eager-load child metrics with selectinload to eliminate N+1 queries.
        stmt = (
            select(EvaluationRunRecord)
            .options(selectinload(EvaluationRunRecord.metrics))
            .order_by(EvaluationRunRecord.created_at.desc(), EvaluationRunRecord.id.desc())
            .offset(offset)
            .limit(limit)
        )
        runs = (await self._session.execute(stmt)).scalars().all()
        return {
            "total": total,
            "items": [
                {
                    "id": r.id,
                    "run_key": r.run_key,
                    "dataset_version": r.dataset_version,
                    "pipeline_name": r.pipeline_name,
                    "status": r.status,
                    "notes": r.notes,
                    "created_at": r.created_at.isoformat(),
                    "metrics": [
                        {
                            "name": m.metric_name,
                            "value": str(m.metric_value),
                            "unit": m.unit,
                        }
                        for m in r.metrics
                    ],
                }
                for r in runs
            ],
        }

    async def purge_expired_jobs(self) -> int:
        now = datetime.now(timezone.utc)
        stmt = delete(ProcessingJobRecord).where(ProcessingJobRecord.expires_at < now)
        res = await self._session.execute(stmt)
        return int(getattr(res, "rowcount", 0) or 0)
