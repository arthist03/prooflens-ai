# ADR-005: Relational Database Strategy (PostgreSQL + Optional Edge D1)

- **Status:** Accepted (2026-12-29)
- **Context:** Mode B needs durable relational storage for anonymous feedback, model versions, evaluation runs, and benchmark metrics—with exact numeric precision (`NUMERIC`) and zero 30-day data-wipe traps.
- **Decision:** Use **PostgreSQL** (local Docker Compose for development; **Neon Free** for cloud Mode B, avoiding Render Free PG's 30-day expiration) via **SQLAlchemy 2.0 + Alembic**. Support **Cloudflare D1 (SQLite)** as an optional ultra-lightweight edge feedback store for public Mode A.
- **Alternatives Considered:** Render Free PG (deletes DB after 30 days), MongoDB (weaker relational integrity and schema constraints for eval runs/metrics), Supabase Free (pauses after 1 week idle).
- **Consequences:** Strong ACID guarantees, real `EXPLAIN ANALYZE` query tuning, exact `NUMERIC` types; Neon scales compute to zero after 5 min idle (slight wake latency on cold Mode B calls, mitigated by static CDN benchmarks).
