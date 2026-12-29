# SCALABILITY.md — Scalability, Reliability, Concurrency & Observability

> **Phase 1 System Design Deliverable** — Distributed systems and scaling principles applied specifically to ProofLens AI.

---

## 1. Core Scaling Mechanisms in ProofLens AI

### 1.1 Vertical vs. Horizontal Scaling
- **Vertical Scaling (Scale-Up):** Adding CPU cores/RAM to a single node (e.g., increasing worker concurrency or moving a self-hosted Mode B container from 1 vCPU/1 GB to 4 vCPU/8 GB). Limited by single-machine hardware ceilings and creates a single point of failure.
- **Horizontal Scaling (Scale-Out):** Running multiple stateless replicas behind a load balancer—or, in **Mode A**, automatically scaling out across **every user's own browser**! Because Mode A runs OCR/CV/matching client-side, `10,000` concurrent users bring `10,000` client CPUs with zero server bottleneck.

### 1.2 Stateless vs. Stateful Services
- **Stateless:** FastAPI application processes (no in-memory user sessions, no local sticky disk state). Any replica can serve any `/api/v1/benchmarks` or `/api/v1/feedback` request, enabling trivial horizontal scaling and clean restarts.
- **Stateful:** PostgreSQL (durable relational records), Redis (ephemeral cache, rate-limit counters, short-lived job states), and client IndexedDB (opt-in local user history). Keeping state confined to dedicated stores makes application compute disposable.

### 1.3 Synchronous vs. Asynchronous Processing
- **Synchronous (`< 200 ms` target):** Health checks, cached benchmark reads, feedback submission, deterministic arithmetic verification.
- **Asynchronous (Event-Driven / Worker Queues):** Browser OCR (`1.5s–4s/page`), multi-page PDF rasterization, and optional Mode B VLM/LangGraph pipelines. Keeping slow work off the UI main thread (Web Workers) and off FastAPI event-loop handlers prevents UI freezes and request-thread starvation.

### 1.4 CDNs & Load Balancing
- **CDN (Cloudflare Pages):** Terminates TLS and caches static HTML/JS/CSS/WASM/JSON at global edge POPs closest to users, absorbing traffic spikes without touching origin servers.
- **Load Balancing (Mode B Self-Hosted / Multi-Instance):** Reverse proxy (Nginx/Caddy/cloud LB) distributes HTTP requests across stateless Uvicorn workers using health checks (`/health/live`, `/health/ready`).

### 1.5 Database Replication & Connection Pooling
- **Connection Pooling:** SQLAlchemy async pool (`pool_size`, `max_overflow`, `pool_pre_ping`) prevents exhausting PostgreSQL's connection limit (`~20–100` connections on free/small tiers).
- **Read Replicas (Future Scale):** If read-heavy benchmark queries ever outgrow Redis caching, read queries route to async read replicas while feedback/eval writes go to the primary node.

---

## 2. Queues, Event-Driven Flow, Backpressure & Consistency

| Concept | How ProofLens AI Implements It |
| :--- | :--- |
| **Queues** | Mode A bounded FIFO job queue in frontend state (`max 2` concurrent Web Workers); Mode B bounded Redis/background queue for optional async jobs. |
| **Event-Driven Updates** | Web Workers emit typed progress events (`PREPROCESSING`, `OCR_PROGRESS`, `COMPLETED`, `CANCELLED`) back to React UI rather than polling. |
| **Backpressure** | Hard limits on batch file count, file size, canvas pixel dimensions, and Mode B queue depth (`HTTP 429` / `503` with `Retry-After`) protect memory before OOM crashes occur. |
| **Idempotency** | Mode B feedback/job POST endpoints accept an `Idempotency-Key` header (stored briefly in Redis or DB unique key) so network retries never create duplicate feedback rows or duplicate expensive jobs. |
| **Rate Limiting** | Redis sliding-window / fixed-window counter per anonymized IP hash protects public Mode B endpoints from abuse. |
| **Consistency** | **Strong ACID consistency** in PostgreSQL for financial/eval metadata (`NUMERIC` / foreign keys); **eventual consistency** (TTL `300s` + explicit versioned key invalidation) for cached benchmark summaries in Redis. |

---

## 3. Observability & Maintainability Plan

- **Structured Metrics:** Track stage latency (`preprocess_ms`, `ocr_ms`, `verify_ms`), cache hit/miss ratio, queue wait time, and failure counts—**without** ever recording document contents, merchant names, or amounts.
- **Health Endpoints:**
  - `/api/v1/health/live` — Fast process liveness check (`200 OK`).
  - `/api/v1/health/ready` — Verifies PostgreSQL connectivity and reports Redis status (`healthy` vs `degraded_cache_bypass`).
- **Maintainability:** Versioned API prefix (`/api/v1`), strict schema contracts, and zero cross-mode coupling so Mode A, B, and C can evolve independently.
