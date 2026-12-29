# COST_ANALYSIS.md — Free-Tier Feasibility & Tech Stack Comparison

*All external service limits below were checked against documentation/search results on **2026-12-29**. Free-tier terms change frequently and must be re-verified before Phase 25 deployment.*

---

## 1. Free-Hosting Feasibility ($0/Month Budget Target)

### Mode A — Public Static Frontend (Primary Product)

| Provider | Free Allowance | Bandwidth / Requests | Commercial Use | Credit Card Required? | Sleep / Expiry Policy | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Cloudflare Pages** | 100 projects, 20k files/deploy, 25 MiB max file, 500 builds/month | **Unlimited** static bandwidth & requests | **Allowed** | No | Never sleeps (global edge CDN) | **PRIMARY CHOICE** |
| **GitHub Pages** | 1 GB published site size, public repos only on free tier | 100 GB/month soft limit | **Restricted** (not for commercial SaaS/storefronts; OSS docs/demos allowed) | No | Never sleeps | **Fallback** (OSS demo/docs) |
| **Vercel Hobby** | 4 hrs active CPU, 360 GB-hrs memory | 100 GB/month bandwidth, 1M CDN reqs | **Prohibited** (personal non-commercial only) | No | Paused if limit hit | **Rejected** for primary public product |

**Mode A Selection:** **Cloudflare Pages** (0 USD/month, unlimited static bandwidth, commercial-use friendly, zero cold start). If the 500 builds/month CI limit were ever approached, GitHub Actions can build the bundle and upload static artifacts directly.

---

### Mode B — Optional Backend, Database & Redis (Free Tiers & Fallbacks)

| Layer | Candidate | Verified Free Limits (2026-12-29) | Card Required? | Sleep / Expiry Catch | Free Fallback |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Edge API + SQLite** | **Cloudflare Workers + D1** | Workers: 100k req/day, 10 ms CPU/req, 128 MB RAM. D1: 10 DBs, 500 MB/DB (5 GB total), 5M row reads/day, 100k row writes/day, 7-day Time Travel | No | Hard cutoff on D1 daily row reads/writes until 00:00 UTC reset; 10 ms CPU limit blocks heavy Python/OCR | Best for **lightweight feedback & benchmark metadata endpoints** |
| **Python API Hosting** | **Hugging Face Spaces (`cpu-basic` / static)** | 2 vCPU, 16 GB RAM; ephemeral disk; note: dynamic Docker/Gradio Spaces may face free-account restrictions vs static HTML or PRO ($9/mo) unless eligible | No | Sleeps after **48h** inactivity (30–60s cold start); ephemeral storage wiped on restart | Local Docker Compose / Render Web Service |
| **Python API Hosting** | **Render Free Web Service** | 0.1 vCPU, 512 MB RAM, 750 hrs/month | No (for free web services) | **Sleeps after 15 min** inactivity (~30–60s cold start); no free background workers | HF Spaces / self-hosted Docker |
| **PostgreSQL** | **Neon Free** | 1 GB/project (20 GB across projects), 100 CU-hours/month, 10 branches | **No** | Compute scales to zero after **5 min** inactivity (fast wake); **no 30-day data deletion** | Local Docker PostgreSQL; Supabase (watch 1-week pause); Render PG expires in **30 days** (avoid!) |
| **PostgreSQL (Alt)** | **Supabase Free** | 500 MB DB, 5 GB egress + 5 GB cached egress, 1 GB file storage, 50k MAU, max 2 active projects | No | **Pauses after 1 week** inactivity (manual unpause); no automated backups | Neon Free |
| **Redis** | **Upstash Free** | 250 MB memory, 500k commands/month, 10 GB bandwidth/month, 1 DB, TLS + REST + TCP | **No** | Hard monthly command/memory caps | Local Docker Redis; Render Key Value (only 25 MB, ephemeral—secondary fallback) |

**Key Architectural Lesson:** Because Render Free PG expires in 30 days, Render Free Web sleeps in 15 minutes, and Supabase pauses after 1 week, **Mode A must NEVER depend on Mode B uptime**. Mode B uses **Neon** (no 30-day wipe) + **Upstash** (250 MB, no card) + **Cloudflare Workers/D1** (for lightweight anonymous feedback) or **local Docker Compose** for full-stack Python development.

---

## 2. Technology Stack Comparison Summary (Pre-ADR Preview)

| Layer | Selected Stack | Alternatives Considered | Why Selected |
| :--- | :--- | :--- | :--- |
| **Frontend** | React + TypeScript + Vite + Tailwind CSS | Next.js / SvelteKit / Vue | Pure client-side SPA compiles to static assets (zero SSR server cost), huge ecosystem, strict TS, Vitest/Playwright compatibility. |
| **Browser OCR / PDF** | Tesseract.js + PDF.js in Web Workers | Cloud OCR APIs / Paddle.js | Zero API cost, offline-capable, complete privacy (no uploads), exposes word-level bounding boxes. |
| **Backend (Mode B)** | Python 3.10+ + FastAPI + Pydantic v2 | Django / Express / Go | Shares Python ecosystem with ML/CV (`OpenCV`, `Scikit-learn`, `PyTorch`), async support, automatic OpenAPI docs, strict validation. |
| **Primary DB (Mode B)** | PostgreSQL (Docker locally / Neon cloud) | MySQL / MongoDB | Strong relational constraints, exact `NUMERIC(19,4)` decimal type, rich indexing & `EXPLAIN ANALYZE` learning value. |
| **Cache / Rate Limit** | Redis (Docker locally / Upstash cloud) | Memcached / In-process dict | Native hashes, sorted sets, TTLs, atomic counters, distributed rate limiting, industry standard for AI backends. |
| **ML / DL** | Scikit-learn + PyTorch -> ONNX Runtime (Web) | TensorFlow.js / Cloud-only GPUs | Clean classical baselines first (logistic regression, GBDT), seamless PyTorch -> ONNX export for zero-server browser inference. |
