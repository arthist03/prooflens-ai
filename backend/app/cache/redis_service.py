import json
import random
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

import redis.asyncio as aioredis
from redis.exceptions import RedisError

CACHE_PREFIX = "pl:v1"


@dataclass
class RateLimitResult:
    allowed: bool
    remaining: int
    reset_after_seconds: int
    backend: str


class RedisCacheService:
    """
    Redis Cache-Aside, Rate Limiting, and Ephemeral Job Status manager
    with graceful circuit-breaker degradation when Redis is unavailable.
    """

    def __init__(self, client: aioredis.Redis | None = None, default_ttl: int = 120) -> None:
        self._client = client
        self._default_ttl = max(5, default_ttl)

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    async def ping(self) -> str:
        if self._client is None:
            return "not_configured"
        try:
            ok = await self._client.ping()
            return "ok" if ok else "unavailable"
        except RedisError:
            return "unavailable"

    async def get_or_set_json(
        self,
        key: str,
        loader: Callable[[], Awaitable[Any]],
        ttl_seconds: int | None = None,
    ) -> tuple[Any, str]:
        """
        Implement Cache-Aside with slight TTL jitter to avoid synchronized stampede expiration.
        Returns (payload, source) where source is 'cache_hit', 'cache_miss', or 'cache_bypass'.
        """
        full_key = f"{CACHE_PREFIX}:{key}"
        if self._client is None:
            return await loader(), "cache_bypass"

        try:
            cached_raw = await self._client.get(full_key)
            if cached_raw is not None:
                return json.loads(cached_raw), "cache_hit"
        except (RedisError, json.JSONDecodeError):
            return await loader(), "cache_bypass"

        data = await loader()
        base_ttl = ttl_seconds if ttl_seconds is not None else self._default_ttl
        jitter = random.randint(0, max(1, min(15, base_ttl // 5)))
        try:
            await self._client.setex(full_key, base_ttl + jitter, json.dumps(data))
        except RedisError:
            return data, "cache_bypass"
        return data, "cache_miss"

    async def invalidate_prefix(self, prefix: str) -> int:
        if self._client is None:
            return 0
        pattern = f"{CACHE_PREFIX}:{prefix}*"
        deleted = 0
        try:
            keys: list[Any] = []
            async for k in self._client.scan_iter(match=pattern, count=100):
                keys.append(k)
            if keys:
                deleted = int(await self._client.delete(*keys))
        except RedisError:
            return 0
        return deleted

    async def check_rate_limit(
        self,
        client_key: str,
        max_requests: int = 60,
        window_seconds: int = 60,
    ) -> RateLimitResult:
        """Fixed-window atomic Redis counter failing open safely when Redis is unavailable."""
        if self._client is None:
            return RateLimitResult(
                allowed=True,
                remaining=max_requests,
                reset_after_seconds=window_seconds,
                backend="bypass",
            )

        rl_key = f"{CACHE_PREFIX}:rl:{client_key}"
        try:
            count = int(await self._client.incr(rl_key))
            if count == 1:
                await self._client.expire(rl_key, window_seconds)
            ttl = int(await self._client.ttl(rl_key))
            remaining = max(0, max_requests - count)
            return RateLimitResult(
                allowed=count <= max_requests,
                remaining=remaining,
                reset_after_seconds=max(1, ttl),
                backend="redis",
            )
        except RedisError:
            return RateLimitResult(
                allowed=True,
                remaining=max_requests,
                reset_after_seconds=window_seconds,
                backend="fallback_open",
            )

    async def set_job_status(
        self,
        job_id: str,
        status: str,
        ttl_seconds: int = 3600,
    ) -> bool:
        if self._client is None:
            return False
        try:
            await self._client.setex(
                f"{CACHE_PREFIX}:job:{job_id}",
                ttl_seconds,
                json.dumps({"job_id": job_id, "status": status}),
            )
            return True
        except RedisError:
            return False

    async def get_job_status(self, job_id: str) -> dict[str, Any] | None:
        if self._client is None:
            return None
        try:
            raw = await self._client.get(f"{CACHE_PREFIX}:job:{job_id}")
            return json.loads(raw) if raw is not None else None
        except (RedisError, json.JSONDecodeError):
            return None
