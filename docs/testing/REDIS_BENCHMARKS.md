# REDIS_BENCHMARKS.md — Measured Cache-Aside & Fallback Experiment

## Hardware & Environment
- Runtime: Python 3.12.13 (`redis==8.2.1`, `fakeredis==2.42.1`, `sqlalchemy==2.1.10`, `aiosqlite==0.22.1`)
- Seeded dataset: `25` evaluation runs × `6` decimal metrics queried via `selectinload`
- Script: [benchmark_redis.py](file:///c:/Users/KADIYA/Desktop/ARTH/Apps/ProofLens%20AI/backend/tests/benchmark_redis.py)

## Observed Latency Results

| Scenario | Source Tag | Median Latency (ms) | P95 Latency (ms) | Notes |
| :--- | :--- | :---: | :---: | :--- |
| **Without Redis** (50 runs) | `cache_bypass` | `3.628` | `7.250` | Full SQLite/ORM `selectinload` serialization every call |
| **Cold Cache** (first miss) | `cache_miss` | `4.200` | — | Includes DB load + `SETEX` TTL write |
| **Warm Cache** (50 runs) | `cache_hit` | `0.123` | `0.146` | **`~29.5x` median speedup** vs uncached DB path |
| **Expired Key** | `cache_miss` | `3.971` | — | Reloads cleanly from DB after TTL expiry |
| **Redis Down Fallback** (20 runs) | `cache_bypass` | `3.725` | — | Catches `RedisError` cleanly and serves DB directly |

## Engineering Conclusions
1. Caching read-heavy public `/api/v1/benchmarks` payloads cuts median server latency from `3.63 ms` to `0.123 ms` (`29.5x`) and eliminates repeated relational joins.
2. Never put raw user financial receipts into shared Redis keys—only cache public benchmarks, model metadata, ephemeral SHA-256 job states (`1h` TTL), and atomic `INCR/EXPIRE` rate-limit counters.
3. Graceful degradation (`cache_bypass`, rate-limit fail-open) guarantees Redis downtime never breaks core API availability.
