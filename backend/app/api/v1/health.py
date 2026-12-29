from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict

from app.core.config import Settings, get_settings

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
async def health_ready(settings: SettingsDep) -> ReadyHealthResponse:
    """Readiness probe reporting database and Redis mode status."""
    return ReadyHealthResponse(
        status="ok",
        version=settings.app_version,
        database="not_configured_phase5",
        redis="not_configured_phase5",
    )
