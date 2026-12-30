# ROADMAP.md — ProofLens AI

Milestone roadmap for **ProofLens AI** across core browser capabilities, full-stack services, ML research, and public release.

---

## Release Milestones

| Milestone | Scope | Status | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **M1: Architecture & Design** | Product planning, HLD/LLD, capacity (`10`–`100k` DAU), module boundaries & 10 ADRs, PostgreSQL/Redis/STRIDE design, UI design system & synthetic prototype | **Complete** | `docs/planning/`, `docs/system-design/`, `docs/architecture/`, `docs/adr/`, `docs/database/`, `docs/security/`, `docs/design/` |
| **M2: Application Foundation** | React/TS/Tailwind UI shell, Light/Dark theme, FastAPI `/api/v1/health/*`, structured errors & redacted logs, CI & Docker configs | **Complete** | `frontend/`, `backend/`, `.github/workflows/ci.yml`, `infrastructure/docker/` |
| **M3: Core Browser MVP (Mode A)** | Multi-file upload, crop/rotate, Web Worker CV & Tesseract.js/PDF.js OCR, structured extraction with bbox highlighting, exact minor-unit verification, formula-safe CSV/XLSX/JSON export, opt-in IndexedDB | **Complete** | Browser scanning, verification, and local export (`CORE-01`–`23`, `CORE-27`–`34`, `CORE-39`–`40`) |
| **M4: Reconciliation & Full-Stack (Mode B)** | CSV import, indexed + bipartite transaction matching, FastAPI endpoints, PostgreSQL migrations, Redis cache-aside & rate limiting, anonymous feedback | **Complete** | Reconciliation engine, Mode B API, SQLAlchemy/Alembic, Redis cache-aside, Feedback page |
| **M5: ML Research, GenAI & MLOps (Mode C)** | Synthetic document generator, calibrated reliability classifier, PyTorch/ONNX Web model, reproducible `/benchmarks` dashboard, optional RAG/VLM & LangGraph HITL workflow, drift monitoring | Planned | `ml/`, `benchmarks/`, public benchmark dashboard |
| **M6: Production Hardening & Release** | Security review, DSA & bundle optimization, full E2E/accessibility QA, Cloudflare Pages public deployment | Planned | Production release & public evaluation benchmark suite |
