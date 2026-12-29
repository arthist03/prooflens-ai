# ADR-006: Redis Strategy (Cache-Aside, Rate Limiting & Fail-Open Bypass)

- **Status:** Accepted (2026-12-29)
- **Context:** Mode B needs low-latency caching for benchmark summaries/model metadata, API rate limiting, and short-lived job status without ever making Redis a single point of failure or leaking sensitive document data.
- **Decision:** Use **Redis** (local Docker Compose; **Upstash Free** `250 MB / 500k cmds/mo` in cloud) implementing **Cache-Aside + Singleflight**, **versioned keys**, **strict TTLs**, **`<= 500 ms` fail-open timeouts**, and a strict ban on storing raw document/CSV content.
- **Alternatives Considered:** In-memory Python `dict` cache (does not share state across workers or teach distributed caching), Memcached (lacks sorted sets/hashes/rate-limit structures).
- **Consequences:** Demonstrates production Redis patterns cleanly and falls back gracefully to PostgreSQL when Redis is down; requires avoiding high-frequency Redis reads for public `/benchmarks` by serving static CDN JSON in Mode A.
