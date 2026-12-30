from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError

from app.models.db import create_engine_and_sessionmaker, init_schema
from app.models.entities import ProcessingJobRecord
from app.repositories.benchmark_repo import BenchmarkRepository
from app.repositories.feedback_repo import FeedbackRepository


def test_alembic_upgrade_downgrade_roundtrip(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_path = tmp_path / "migration_test.db"
    monkeypatch.setenv("PROOFLENS_DATABASE_URL", f"sqlite+aiosqlite:///{db_path.as_posix()}")
    from app.core.config import get_settings

    get_settings.cache_clear()
    ini_path = Path(__file__).resolve().parents[1] / "alembic.ini"
    cfg = Config(str(ini_path))
    cfg.set_main_option("script_location", str(ini_path.parent / "migrations"))

    command.upgrade(cfg, "head")
    sync_engine = create_engine(f"sqlite:///{db_path.as_posix()}")
    tables = set(inspect(sync_engine).get_table_names())
    expected_tables = {
        "feedback",
        "model_versions",
        "evaluation_runs",
        "evaluation_metrics",
        "processing_jobs",
    }
    assert expected_tables.issubset(tables)
    # Inspect SQLite query plan confirming composite index usage
    with sync_engine.connect() as conn:
        query_sql = (
            "EXPLAIN QUERY PLAN SELECT * FROM evaluation_metrics "
            "WHERE run_id = 1 AND metric_name = 'brier'"
        )
        plan = conn.execute(text(query_sql)).fetchall()
        assert any("ix_eval_metrics_run_name" in str(row) for row in plan)
    sync_engine.dispose()

    command.downgrade(cfg, "base")
    sync_engine2 = create_engine(f"sqlite:///{db_path.as_posix()}")
    remaining = set(inspect(sync_engine2).get_table_names())
    assert "feedback" not in remaining
    sync_engine2.dispose()
    get_settings.cache_clear()


@pytest.mark.anyio
async def test_repositories_acid_constraints_and_decimal_metrics(tmp_path: Path) -> None:
    db_path = tmp_path / "repo_test.db"
    engine, factory = create_engine_and_sessionmaker(f"sqlite+aiosqlite:///{db_path.as_posix()}")
    await init_schema(engine)

    async with factory() as session:
        fb_repo = FeedbackRepository(session)
        await fb_repo.create(
            rating=5,
            category="ocr_accuracy",
            comment="Very helpful discrepancy explanation",
            app_version="0.2.0",
            consent_acknowledged=True,
        )
        bm_repo = BenchmarkRepository(session)
        model = await bm_repo.upsert_model_version(
            name="reliability_calibrator",
            version="1.0.0",
            task="confidence_calibration",
            artifact_path="ml/artifacts/calibrator.pkl",
            summary_json='{"brier": 0.042}',
        )
        await bm_repo.create_evaluation_run(
            run_key="exp_e_calibrated",
            dataset_version="ds_v1",
            pipeline_name="Experiment E",
            model_version_id=model.id,
            metrics=[("brier_score", Decimal("0.041250"), "score")],
        )
        session.add(
            ProcessingJobRecord(
                id="job_old",
                idempotency_key="idem_old",
                status="completed",
                document_sha256="a" * 64,
                created_at=datetime.now(timezone.utc) - timedelta(hours=3),
                expires_at=datetime.now(timezone.utc) - timedelta(hours=1),
            )
        )
        await session.commit()

    async with factory() as session:
        fb_repo = FeedbackRepository(session)
        summary = await fb_repo.get_summary()
        assert summary["total_count"] == 1
        assert summary["mean_rating"] == 5.0

        bm_repo = BenchmarkRepository(session)
        runs = await bm_repo.list_evaluation_runs()
        assert runs["total"] == 1
        assert runs["items"][0]["metrics"][0]["value"] == "0.041250"
        purged = await bm_repo.purge_expired_jobs()
        assert purged == 1
        await session.commit()

    # Check rating CHECK constraint [1..5]
    async with factory() as session:
        fb_repo = FeedbackRepository(session)
        with pytest.raises(IntegrityError):
            await fb_repo.create(
                rating=9,
                category="other",
                comment=None,
                app_version="0.2.0",
                consent_acknowledged=True,
            )
        await session.rollback()

    await engine.dispose()
