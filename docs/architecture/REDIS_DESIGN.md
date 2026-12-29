# REDIS_DESIGN.md — Redis Data Structures, Keys, TTLs & Security

> **Phase 3 Redis Design Deliverable** — Public Mode A runs 100% without Redis; Mode B uses Redis with strict privacy and fail-open rules.

---

## 1. Strict Privacy Rule (Zero Sensitive Data in Redis)

**Redis must NEVER store:**
- Raw receipt/invoice images or PDFs
- Extracted merchant names, dates, totals, or line items
- Uploaded bank CSV rows or unhashed user IP addresses / emails
- Credentials or session secrets in plain text

Redis stores **only** public aggregate benchmark caches, model metadata, anonymized rate-limit counters, idempotency tokens, and transient non-sensitive job status metadata.

---

## 2. Key Inventory, Data Types & TTLs

| Use Case | Key Pattern | Redis Type | TTL | Eviction / Invalidation |
| :--- | :--- | :--- | :---: | :--- |
| **Public benchmark cache** | `prooflens:v1:benchmarks:list:p{page}:s{size}:{model}` | `String` (JSON) | `300s` (+`0..30s` jitter) | Explicit prefix bump (`v1` -> `v2`) or `DEL` on new eval run |
| **Negative cache (missing run)** | `prooflens:v1:benchmarks:missing:{id}` | `String` (`"1"`) | `30s` | Auto-expires; prevents repeated invalid DB lookups |
| **Active model metadata** | `prooflens:v1:models:active` | `Hash` / `String` | `600s` | Invalidated on `model_versions` update |
| **Stampede lock (singleflight)** | `prooflens:v1:lock:benchmarks:{key_hash}` | `String` (`SET NX EX`) | `10s` | Released via Lua compare-and-del or `10s` safety expiry |
| **API sliding-window rate limit** | `prooflens:v1:rl:{route}:{ip_hmac_sha256}` | `Sorted Set` (`ZSET`) | `60s` | `ZREMRANGEBYSCORE` prunes expired timestamps atomically |
| **Idempotency key guard** | `prooflens:v1:idem:feedback:{key_hash}` | `String` (status/id) | `86400s` (`24h`) | Prevents duplicate feedback writes on retry |
| **Optional job status & progress** | `prooflens:v1:job:{job_id}` | `Hash` (`status`, `pct`, `updated_at`) | `3600s` (`1h`) | Updated atomically via `HSET` (zero document text!) |
| **Optional job queue (only if needed)** | `prooflens:v1:queue:verify` | `List` (`LPUSH`/`BRPOP`) | Bounded (`MAX_LEN=100`) | Used only when Mode B async workers are enabled |

---

## 3. Memory, Eviction, Persistence & Connection Policy

- **Max Memory & Eviction:** Configure `maxmemory 128mb` (local Docker) / `250 MB` (Upstash Free) with **`volatile-lru`** (or `allkeys-lru` if rate-limit keys also carry TTLs — all keys above have explicit TTLs!).
- **Persistence:** Mode B treats Redis as an **ephemeral cache & transient state layer** (`RDB`/`AOF` optional locally; zero durability reliance since PostgreSQL holds canonical records).
- **Connection Pooling & Timeouts:**
  - `socket_connect_timeout = 0.5s`, `socket_timeout = 0.5s`
  - `max_connections = 20`
  - **Fail-Open Behavior:** Any `RedisError` / `TimeoutError` logs one redacted warning and falls back directly to PostgreSQL (`X-Cache: BYPASS`) or in-memory bounded token bucket.

---

## 4. Security Controls for Redis

1. **Network Isolation:** Bind local Redis to `127.0.0.1` / internal Docker network only—never expose port `6379` to the public internet.
2. **Authentication & TLS:** Require `REDIS_PASSWORD` (`requirepass` / ACL least-privilege user) and enforce `rediss://` (TLS) when connecting to Upstash.
3. **Zero Frontend Exposure:** Connection URLs/tokens stay strictly in server environment variables (`backend/.env`), never in `VITE_*` frontend config.
