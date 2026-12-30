from typing import Annotated

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.dependencies import CacheDep

router = APIRouter(prefix="/health", tags=["health"])
SettingsDep = Annotated[Settings, Depends(get_settings)]


class LiveHealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str
    version: str
    environment: str


class ReadyHealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str
    version: str
    database: str
    redis: str


@router.get("/live", response_model=LiveHealthResponse)
async def health_live(settings: SettingsDep) -> LiveHealthResponse:
    """Fast process liveness probe."""
    return LiveHealthResponse(
        status="ok",
        version=settings.app_version,
        environment=settings.environment,
    )


@router.get("/ready", response_model=ReadyHealthResponse)
async def health_ready(
    request: Request,
    settings: SettingsDep,
    cache: CacheDep,
) -> ReadyHealthResponse:
    """Readiness probe checking SQLAlchemy DB connectivity and Redis ping."""
    db_status = "not_configured"
    factory: async_sessionmaker[AsyncSession] | None = getattr(
        request.app.state, "db_factory", None
    )
    if factory is not None:
        try:
            async with factory() as session:
                await session.execute(text("SELECT 1"))
            db_status = "ok"
        except Exception:
            db_status = "unavailable"

    redis_status = await cache.ping()
    return ReadyHealthResponse(
        status="ok" if db_status == "ok" else "degraded",
        version=settings.app_version,
        database=db_status,
        redis=redis_status,
    )
