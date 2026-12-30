import json
import logging

from fastapi import status
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.exceptions import AppError
from app.core.logging import JsonLogFormatter
from app.main import create_app


def test_health_live_and_ready(tmp_path) -> None:  # type: ignore[no-untyped-def]
    db_file = tmp_path / "health_test.db"
    app = create_app(Settings(database_url=f"sqlite+aiosqlite:///{db_file.as_posix()}"))
    with TestClient(app) as client:
        live = client.get("/api/v1/health/live")
        assert live.status_code == 200
        assert live.json()["status"] == "ok"
        assert live.headers["X-Content-Type-Options"] == "nosniff"
        assert live.headers["X-Request-ID"].startswith("req_")

        ready = client.get("/api/v1/health/ready")
        assert ready.status_code == 200
        assert ready.json()["status"] == "ok"
        assert ready.json()["database"] == "ok"


def test_structured_404_error_envelope() -> None:
    app = create_app()
    client = TestClient(app)

    res = client.get("/api/v1/does-not-exist", headers={"X-Request-ID": "req_custom_123"})
    assert res.status_code == 404
    body = res.json()
    assert body["error"]["code"] == "RESOURCE_NOT_FOUND"
    assert body["error"]["request_id"] == "req_custom_123"


def test_app_error_handler() -> None:
    app = create_app()

    @app.get("/api/v1/test-domain-error")
    async def trigger_error() -> None:
        raise AppError(
            code="VALIDATION_UNSUPPORTED_FILE",
            message="Unsupported format.",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    client = TestClient(app)
    res = client.get("/api/v1/test-domain-error")
    assert res.status_code == 415
    assert res.json()["error"]["code"] == "VALIDATION_UNSUPPORTED_FILE"


def test_json_logger_drops_arbitrary_sensitive_attributes() -> None:
    formatter = JsonLogFormatter()
    record = logging.LogRecord(
        name="prooflens",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="http_request",
        args=(),
        exc_info=None,
    )
    record.request_id = "req_safe"
    record.raw_receipt_text = "SECRET_MERCHANT_$999.99"

    serialized = formatter.format(record)
    parsed = json.loads(serialized)
    assert parsed["request_id"] == "req_safe"
    assert "raw_receipt_text" not in parsed
    assert "SECRET_MERCHANT" not in serialized


def test_oversized_content_length_rejected() -> None:
    app = create_app(Settings(max_request_bytes=128))
    client = TestClient(app)

    res = client.post(
        "/api/v1/health/live",
        headers={"Content-Length": "512"},
    )
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "VALIDATION_FILE_TOO_LARGE"
