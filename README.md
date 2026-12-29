# ProofLens AI

**Trust every number.**

ProofLens AI is an open-source, privacy-first AI document intelligence, arithmetic verification, and transaction reconciliation platform. Users scan receipts, invoices, and bills alongside transaction CSVs to extract structured fields, verify arithmetic, detect potential duplicates, reconcile transactions, trace values back to source coordinates, and export corrected results—running locally in the browser by default.

> **Disclaimer:** ProofLens AI assists human document review. It never claims that a document is legally valid, authentic, non-fraudulent, or financially certified based solely on a model prediction or arithmetic check.

---

## Current Development Status

- **Phase 5 — Development Environment and Foundation:** Complete (`frontend/` + `backend/` foundation, health checks, structured error handling, redacted JSON logging, CI pipeline, Dockerfiles, and unit tests).
- **Core Scanning, OCR, Verification, Reconciliation & ML:** Planned across upcoming phases (see [ROADMAP.md](ROADMAP.md) and [FEATURE_MATRIX.md](docs/testing/FEATURE_MATRIX.md)).
- **Live Public Deployment:** Not yet deployed (planned on Cloudflare Pages in Phase 10 / Phase 25).

---

## Problem Statement

Freelancers, students, small business owners, and accountants routinely handle messy receipts, multi-format invoices, tax discrepancies, and tedious bank CSV reconciliation. Commercial tools require recurring subscriptions and upload sensitive financial records to third-party servers, while raw open-source OCR libraries return unstructured text with zero arithmetic validation, source-coordinate traceability, calibrated uncertainty, or bank matching.

## Target Users

1. **Freelancers & Independent Contractors** reconciling expenses without SaaS subscriptions.
2. **Small Business Owners & Bookkeepers** auditing vendor bills for subtotal, tax, and duplicate errors.
3. **Students & Everyday Users** tracking shared or personal budgets locally without sign-up walls.
4. **AI/ML Engineers & Researchers** inspecting reproducible OCR, calibration, and reconciliation benchmarks.

---

## Key Features & Status

See [FEATURE_MATRIX.md](docs/testing/FEATURE_MATRIX.md) for all 40 core + 20 advanced features.

| Capability Area | Scope | Status |
| :--- | :--- | :--- |
| Foundation Shell & Theme | Accessible React + TS + Tailwind shell, Light/Dark theme, FastAPI `/api/v1/health/*`, structured errors & logs | **Implemented & Tested** (Phase 5) |
| Document Ingestion | Multi-file upload, drag-and-drop, camera capture, PDFs, rotate/crop, quality scoring | Planned (Phases 6–7) |
| OCR & Extraction | Browser-local Web Worker OCR, structured fields, line items, bbox source highlighting | Planned (Phases 7–8) |
| Verification Engine | Exact minor-unit/`Decimal` arithmetic checks, tax/discount/refund rules, discrepancy explanations | Planned (Phase 9) |
| Export & Local History | Formula-safe CSV/XLSX/JSON export, opt-in IndexedDB history, one-click data wipe | Planned (Phase 10) |
| Transaction Reconciliation | CSV import, column mapping, indexed + bipartite matching, ambiguity detection | Planned (Phase 11) |
| Full-Stack & MLOps (Mode B/C) | PostgreSQL, Redis cache/rate limits, calibrated ML, ONNX Web, benchmarks, RAG/LangGraph | Planned (Phases 12–22) |

---

## Technical Architecture

ProofLens AI isolates three operating modes so the public browser application remains `$0/month`, offline-capable, and unaffected if optional backend tiers sleep:

- **Mode A — Public Browser Application:** React + TypeScript + Web Workers + Tesseract.js + PDF.js + IndexedDB (zero mandatory server or API key).
- **Mode B — Optional Full-Stack / Self-Hosted:** FastAPI modular monolith + PostgreSQL + Redis + Docker Compose.
- **Mode C — Offline Research & Benchmarking:** Python + Pandas + Scikit-learn + PyTorch + ONNX + reproducible synthetic evaluation suites.

```mermaid
flowchart LR
    User["User Browser (Mode A: Local-First)"] -->|"Files stay local by default"| Worker["Web Worker: Preprocess + OCR + Parse + Verify"]
    Worker -->|"Opt-in local history"| IDB["IndexedDB"]
    User -.->|"Optional anonymous feedback / benchmarks"| API["FastAPI Backend (Mode B)"]
    API --> PG["PostgreSQL (Metadata, Benchmarks, Feedback)"]
    API --> Redis["Redis (Cache-Aside, Rate Limits, Job State)"]
    Research["Research Pipeline (Mode C)"] -->|"Synthetic Data + Training + Calibration"| ONNX["Exported ONNX / Benchmark Reports"]
    ONNX -->|"Static CDN JSON / Client Weights"| User
```

### Architecture & Design Documentation
- **System Design:** [HLD](docs/system-design/HLD.md) · [LLD](docs/system-design/LLD.md) · [Capacity Planning](docs/system-design/CAPACITY_PLANNING.md) · [Scalability](docs/system-design/SCALABILITY.md) · [Data Flow](docs/system-design/DATA_FLOW.md) · [Failure Handling](docs/system-design/FAILURE_HANDLING.md)
- **Software Architecture & ADRs:** [Architecture](docs/architecture/ARCHITECTURE.md) · [Module Boundaries](docs/architecture/MODULE_BOUNDARIES.md) · [API Contracts](docs/architecture/API_CONTRACTS.md) · [Error Handling](docs/architecture/ERROR_HANDLING.md) · [ADRs](docs/architecture/DECISION_INDEX.md)
- **Database, Redis & Security:** [ER Diagram](docs/database/ER_DIAGRAM.md) · [Schema](docs/database/SCHEMA.md) · [Indexing](docs/database/INDEXING.md) · [Redis Design](docs/architecture/REDIS_DESIGN.md) · [Threat Model](docs/security/THREAT_MODEL.md) · [Privacy Architecture](docs/security/PRIVACY_ARCHITECTURE.md)
- **UI/UX Design & Prototype:** [Design System](docs/design/DESIGN_SYSTEM.md) · [Wireframes](docs/design/WIREFRAMES.md) · [UI States & A11y](docs/design/UI_STATES_AND_A11Y.md) · [Synthetic Prototype](docs/design/prototype/index.html)

---

## Technology Stack

- **Frontend:** React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, Zod, Lucide Icons, Vitest, React Testing Library
- **Backend (Mode B):** Python 3.10+, FastAPI, Pydantic v2, Uvicorn, HTTPX, Pytest, Ruff, MyPy
- **ML & CV (Planned Phases 7, 16–22):** Tesseract.js, PDF.js, OpenCV, Pandas, Scikit-learn, PyTorch, ONNX Runtime
- **Infrastructure (`$0/month` Baseline):** Cloudflare Pages (static hosting), GitHub Actions CI, Docker Compose, Neon PostgreSQL & Upstash Redis (optional cloud Mode B)

---

## Local Installation & Running

### Prerequisites
- **Node.js** `20+` (`v24.19.0` verified) & **npm** (`11.8.0` verified)
- **Python** `3.10+` (`3.10.11` / `3.12.13` via `uv` verified) & **uv** (`0.11.8` verified)

### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 2. Backend (Optional Mode B API)
```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```
Health endpoints:
- `GET http://127.0.0.1:8000/api/v1/health/live`
- `GET http://127.0.0.1:8000/api/v1/health/ready`
- OpenAPI docs: `http://127.0.0.1:8000/api/docs`

### 3. Environment Variables
Copy `.env.example`, `frontend/.env.example`, and `backend/.env.example` to `.env` when customizing configuration. Mode A works out of the box with zero secrets.

### 4. Docker Setup
Container definitions live in [infrastructure/docker/](infrastructure/docker/docker-compose.yml). *(PostgreSQL and Redis services will be added to `docker-compose.yml` in Phases 13–14.)*
```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build
```

---

## Testing & Quality Checks

### Frontend
```bash
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

### Backend
```bash
cd backend
uv run ruff check .
uv run mypy app tests
uv run pytest -v
```

---

## Privacy and Security

- **Local-First Default:** Mode A keeps documents inside browser memory; zero uploads occur without explicit user action.
- **Redacted Logging:** Backend JSON logs enforce a strict field allowlist (`request_id`, `method`, `route`, `status_code`, `latency_ms`) and drop arbitrary attributes.
- **Size & Input Validation:** Configurable request-size guards (`PROOFLENS_MAX_REQUEST_BYTES`) and strict Pydantic `extra="forbid"` schemas.
- **Vulnerability Reporting:** See [SECURITY.md](SECURITY.md).

---

## Known Limitations (Current Phase 5 Baseline)

- Document upload, image crop/rotate, OCR, arithmetic verification, and CSV reconciliation are scheduled for Phases 6–11 and are not active in the UI yet.
- Benchmark results have not been generated yet (scheduled in Phases 16–19).
- PostgreSQL and Redis integrations are designed (Phase 3) and scheduled for implementation in Phases 13–14.

---

## Roadmap, Contributing & License

- **Roadmap:** [ROADMAP.md](ROADMAP.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **License:** [MIT License](LICENSE)

## Author

**Arth Kadiya**
- GitHub: https://github.com/arthist03
- Portfolio: https://arthkadiya.me/
