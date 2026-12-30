import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

import redis.asyncio as aioredis
from fastapi import APIRouter, FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.audit import router as audit_router
from app.api.v1.benchmarks import router as benchmarks_router
from app.api.v1.feedback import router as feedback_router
from app.api.v1.health import router as health_router
from app.cache.redis_service import RedisCacheService
from app.core.config import Settings, get_settings
from app.core.exceptions import ErrorBody, ErrorResponse, register_exception_handlers
from app.core.logging import configure_logging
from app.models.db import create_engine_and_sessionmaker, init_schema


def create_app(
    settings: Settings | None = None,
    *,
    redis_client: aioredis.Redis | None = None,
) -> FastAPI:
    """Construct and configure the FastAPI modular monolith."""
    cfg = settings or get_settings()
    logger = configure_logging(cfg.log_level)

    engine, db_factory = create_engine_and_sessionmaker(cfg.database_url)
    resolved_redis = redis_client
    if resolved_redis is None and cfg.redis_url:
        resolved_redis = aioredis.from_url(
            cfg.redis_url,
            decode_responses=True,
            socket_connect_timeout=1.5,
            socket_timeout=1.5,
        )
    cache_service = RedisCacheService(
        client=resolved_redis, default_ttl=cfg.cache_ttl_seconds
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        await init_schema(engine)
        application.state.db_engine = engine
        application.state.db_factory = db_factory
        application.state.cache = cache_service
        try:
            yield
        finally:
            if resolved_redis is not None:
                await resolved_redis.aclose()
            await engine.dispose()

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    app.state.settings = cfg
    app.state.db_engine = engine
    app.state.db_factory = db_factory
    app.state.cache = cache_service

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Idempotency-Key", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context_middleware(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request_id = request.headers.get("X-Request-ID") or f"req_{uuid.uuid4().hex[:12]}"
        request.state.request_id = request_id
        started = time.perf_counter()

        content_length_raw = request.headers.get("content-length")
        if content_length_raw is not None:
            try:
                content_length = int(content_length_raw)
            except ValueError:
                err = ErrorResponse(
                    error=ErrorBody(
                        code="VALIDATION_INVALID_INPUT",
                        message="Invalid Content-Length header.",
                        retryable=False,
                        request_id=request_id,
                    )
                )
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content=err.model_dump(),
                )
            if content_length > cfg.max_request_bytes:
                err = ErrorResponse(
                    error=ErrorBody(
                        code="VALIDATION_FILE_TOO_LARGE",
                        message=f"Request exceeds max size limit ({cfg.max_request_bytes} bytes).",
                        retryable=False,
                        request_id=request_id,
                    )
                )
                return JSONResponse(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    content=err.model_dump(),
                )

        response = await call_next(request)
        latency_ms = round((time.perf_counter() - started) * 1000.0, 2)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Content-Security-Policy"] = "default-src 'self'"

        logger.info(
            "http_request",
            extra={
                "request_id": request_id,
                "method": request.method,
                "route": request.url.path,
                "status_code": response.status_code,
                "latency_ms": latency_ms,
                "event": "http_request",
            },
        )
        return response

    register_exception_handlers(app)

    v1_router = APIRouter(prefix="/api/v1")
    v1_router.include_router(health_router)
    v1_router.include_router(feedback_router)
    v1_router.include_router(benchmarks_router)
    v1_router.include_router(audit_router)
    app.include_router(v1_router)

    return app


app = create_app()
