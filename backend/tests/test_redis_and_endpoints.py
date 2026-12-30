from pathlib import Path

import fakeredis.aioredis
from fastapi.testclient import TestClient
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core.config import Settings
from app.main import create_app


class _FailingRedis(fakeredis.aioredis.FakeRedis):
    async def get(self, *args: object, **kwargs: object) -> None:
        raise RedisConnectionError("Simulated Redis outage")

    async def ping(self, *args: object, **kwargs: object) -> bool:
        raise RedisConnectionError("Simulated Redis outage")

    async def incr(self, *args: object, **kwargs: object) -> int:
        raise RedisConnectionError("Simulated Redis outage")


def test_feedback_benchmarks_cache_aside_and_rate_limit(tmp_path: Path) -> None:
    db_file = tmp_path / "api_test.db"
    fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    app = create_app(
        Settings(
            database_url=f"sqlite+aiosqlite:///{db_file.as_posix()}",
            rate_limit_rpm=10,
            cache_ttl_seconds=60,
        ),
        redis_client=fake_redis,
    )

    with TestClient(app) as client:
        # 1. Readiness reports both DB and Redis OK
        ready = client.get("/api/v1/health/ready")
        assert ready.status_code == 200
        assert ready.json()["database"] == "ok"
        assert ready.json()["redis"] == "ok"

        # 2. Benchmarks endpoint exhibits cold miss then warm hit
        b1 = client.get("/api/v1/benchmarks")
        assert b1.status_code == 200
        assert b1.headers["X-Cache-Status"] == "cache_miss"

        b2 = client.get("/api/v1/benchmarks")
        assert b2.status_code == 200
        assert b2.headers["X-Cache-Status"] == "cache_hit"

        # 3. Feedback submission rejects accidental credit-card sequences cleanly
        bad_fb = client.post(
            "/api/v1/feedback",
            json={
                "rating": 4,
                "category": "ocr_accuracy",
                "comment": "My card 4111 1111 1111 1111 failed",
            },
        )
        assert bad_fb.status_code == 422

        # 4. Valid anonymous feedback stores and refreshes summary
        ok_fb = client.post(
            "/api/v1/feedback",
            json={
                "rating": 5,
                "category": "arithmetic_verification",
                "comment": "Caught a subtle GST mismatch right away.",
            },
        )
        assert ok_fb.status_code == 201
        summary = client.get("/api/v1/feedback/summary")
        assert summary.status_code == 200
        assert summary.json()["total_count"] == 1
        assert summary.json()["mean_rating"] == 5.0

        # 5. Server-side Mode B arithmetic verification endpoint (exclusive & inclusive)
        v_excl = client.post(
            "/api/v1/audit/verify",
            json={
                "currency": "USD",
                "subtotal_minor_units": 1325,
                "discount_minor_units": 125,
                "tax_minor_units": 108,
                "additional_charges_minor_units": 150,
                "total_minor_units": 1658,
            },
        )
        assert v_excl.status_code == 200
        assert v_excl.json()["status"] == "discrepancy"
        assert v_excl.json()["discrepancy_minor_units"] == 200

        v_incl = client.post(
            "/api/v1/audit/verify",
            json={
                "currency": "GBP",
                "subtotal_minor_units": 1000,
                "tax_minor_units": 167,
                "total_minor_units": 1000,
                "tax_mode": "auto",
            },
        )
        assert v_incl.status_code == 200
        assert v_incl.json()["status"] == "balanced"
        assert v_incl.json()["resolved_tax_mode"] == "inclusive"

        # 6. Rate limiting hits 429 cleanly after configured budget (max 5 requests on feedback)
        for _ in range(5):
            client.post(
                "/api/v1/feedback",
                json={"rating": 4, "category": "ui_ux"},
            )
        limited = client.post(
            "/api/v1/feedback",
            json={"rating": 4, "category": "ui_ux"},
        )
        assert limited.status_code == 429
        assert limited.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_graceful_degradation_when_redis_fails(tmp_path: Path) -> None:
    db_file = tmp_path / "fallback_test.db"
    failing_redis = _FailingRedis(decode_responses=True)
    app = create_app(
        Settings(database_url=f"sqlite+aiosqlite:///{db_file.as_posix()}"),
        redis_client=failing_redis,
    )
    with TestClient(app) as client:
        ready = client.get("/api/v1/health/ready")
        assert ready.status_code == 200
        assert ready.json()["redis"] == "unavailable"

        bm = client.get("/api/v1/benchmarks")
        assert bm.status_code == 200
        assert bm.headers["X-Cache-Status"] == "cache_bypass"
