import json
import logging
from datetime import datetime, timezone
from typing import Any

SAFE_LOG_FIELDS = frozenset(
    {
        "request_id",
        "method",
        "route",
        "status_code",
        "latency_ms",
        "cache_status",
        "event",
    }
)


class JsonLogFormatter(logging.Formatter):
    """Format logs as JSON using a strict allowlist to prevent sensitive data leaks."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for field in SAFE_LOG_FIELDS:
            if hasattr(record, field):
                payload[field] = getattr(record, field)
        return json.dumps(payload, ensure_ascii=True)


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure root JSON logger cleanly without duplicating handlers."""
    logger = logging.getLogger("prooflens")
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonLogFormatter())
        logger.addHandler(handler)
    logger.propagate = False
    return logger
