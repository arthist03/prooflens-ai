"""Reproducible Redis Cache-Aside vs Uncached DB vs Unavailable Fallback Benchmark."""

import asyncio
import statistics
import time
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory

import fakeredis.aioredis
from redis.exceptions import ConnectionError as RedisConnectionError

from app.cache.redis_service import RedisCacheService
from app.models.db import create_engine_and_sessionmaker, init_schema
from app.repositories.benchmark_repo import BenchmarkRepository


class _DownRedis(fakeredis.aioredis.FakeRedis):
    async def get(self, *args: object, **kwargs: object) -> None:
        raise RedisConnectionError("Down")


async def run_experiment() -> None:
    with TemporaryDirectory() as tmp:
        db_url = f"sqlite+aiosqlite:///{(Path(tmp) / 'bench.db').as_posix()}"
        engine, factory = create_engine_and_sessionmaker(db_url)
        await init_schema(engine)

        async with factory() as session:
            repo = BenchmarkRepository(session)
            for idx in range(25):
                await repo.create_evaluation_run(
                    run_key=f"bench_{idx}",
                    dataset_version="ds_v1",
                    pipeline_name=f"Pipeline {idx}",
                    metrics=[(f"metric_{m}", Decimal("0.912345"), "ratio") for m in range(6)],
                )
            await session.commit()

        async def db_loader() -> dict[str, object]:
            async with factory() as s:
                return await BenchmarkRepository(s).list_evaluation_runs(limit=25)

        fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
        cache_live = RedisCacheService(client=fake_redis, default_ttl=120)
        cache_none = RedisCacheService(client=None)
        cache_down = RedisCacheService(client=_DownRedis(decode_responses=True))

        # 1. Without Redis (50 iterations)
        no_redis_times = []
        for _ in range(50):
            t0 = time.perf_counter()
            await cache_none.get_or_set_json("exp:runs", db_loader)
            no_redis_times.append((time.perf_counter() - t0) * 1000)

        # 2. Cold Cache (after flush)
        await fake_redis.flushall()
        t0 = time.perf_counter()
        _, src_cold = await cache_live.get_or_set_json("exp:runs", db_loader)
        cold_ms = (time.perf_counter() - t0) * 1000

        # 3. Warm Cache (50 iterations)
        warm_times = []
        for _ in range(50):
            t0 = time.perf_counter()
            _, src_warm = await cache_live.get_or_set_json("exp:runs", db_loader)
            warm_times.append((time.perf_counter() - t0) * 1000)

        # 4. Expired key
        await fake_redis.delete("pl:v1:exp:runs")
        t0 = time.perf_counter()
        _, src_expired = await cache_live.get_or_set_json("exp:runs", db_loader)
        expired_ms = (time.perf_counter() - t0) * 1000

        # 5. Redis unavailable graceful fallback (20 iterations)
        down_times = []
        for _ in range(20):
            t0 = time.perf_counter()
            _, src_down = await cache_down.get_or_set_json("exp:runs", db_loader)
            down_times.append((time.perf_counter() - t0) * 1000)

        no_redis_sorted = sorted(no_redis_times)
        print(
            {
                "without_redis_median_ms": round(statistics.median(no_redis_times), 3),
                "without_redis_p95_ms": round(no_redis_sorted[int(0.95 * len(no_redis_sorted))], 3),
                "cold_cache_ms": round(cold_ms, 3),
                "cold_source": src_cold,
                "warm_cache_median_ms": round(statistics.median(warm_times), 3),
                "warm_cache_p95_ms": round(sorted(warm_times)[int(0.95 * len(warm_times))], 3),
                "warm_source": src_warm,
                "expired_key_ms": round(expired_ms, 3),
                "expired_source": src_expired,
                "redis_down_fallback_median_ms": round(statistics.median(down_times), 3),
                "down_source": src_down,
            }
        )

        await fake_redis.aclose()
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(run_experiment())
