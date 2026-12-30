from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.cache.redis_service import RedisCacheService
from app.core.config import Settings, get_settings


async def get_db_session(request: Request) -> AsyncIterator[AsyncSession]:
    """Yield request-scoped async DB session from app.state factory."""
    factory: async_sessionmaker[AsyncSession] = request.app.state.db_factory
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def get_cache_service(request: Request) -> RedisCacheService:
    """Return shared RedisCacheService (gracefully degrades if Redis is absent)."""
    return request.app.state.cache  # type: ignore[no-any-return]


def get_app_settings(request: Request) -> Settings:
    """Return app-bound Settings (preserving overrides passed into create_app)."""
    app_settings = getattr(request.app.state, "settings", None)
    return app_settings if isinstance(app_settings, Settings) else get_settings()


DbSessionDep = Annotated[AsyncSession, Depends(get_db_session)]
CacheDep = Annotated[RedisCacheService, Depends(get_cache_service)]
SettingsDep = Annotated[Settings, Depends(get_app_settings)]
