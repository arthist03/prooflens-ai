# ProofLens AI

**Trust every number.**

ProofLens AI is an open-source, privacy-first **AI Expense Auditor** that helps people and businesses find where they may be losing money. Users scan receipts, invoices, and bills alongside bank transaction CSVs to extract structured fields, verify arithmetic, surface overcharges and tax mismatches, detect duplicate bills, reconcile unmatched transactions, trace values back to source coordinates, and export corrected results—running locally in the browser by default.

> **Disclaimer:** ProofLens AI assists human document review. It never claims that a document is legally valid, authentic, non-fraudulent, or financially certified based solely on a model prediction or arithmetic check.

---

## Problem Statement

People and businesses quietly lose money every month to vendor billing mistakes, miscalculated taxes, missed discounts, duplicate invoice submissions, and unreconciled card charges. Commercial platforms require recurring subscriptions and upload sensitive financial records to third-party servers, while raw open-source OCR libraries return unstructured text without arithmetic auditing, source-coordinate traceability, calibrated uncertainty, or bank matching.

## Target Users

1. **Freelancers & Independent Contractors** reconciling business expenses without SaaS subscriptions.
2. **Small Business Owners & Bookkeepers** auditing vendor bills for subtotal, tax, discount, and duplicate errors.
3. **Students & Everyday Users** tracking shared or personal budgets locally without sign-up walls.
4. **AI/ML Engineers & Researchers** evaluating reproducible OCR preprocessing, confidence calibration, and transaction matching benchmarks.

---

## Product Capabilities & Current Status

See [ROADMAP.md](ROADMAP.md) and [FEATURE_MATRIX.md](docs/testing/FEATURE_MATRIX.md) for the full feature tracker.

| Capability Area | Scope | Status |
| :--- | :--- | :--- |
| Web & API Foundation | Accessible React + TypeScript UI shell, Light/Dark theme, FastAPI `/api/v1/health/*`, structured errors & allowlist JSON logging | **Available** |
| Document Ingestion | Multi-file upload, drag-and-drop, camera capture, magic-byte validation, image preview, 90-degree rotation, cropping, and synthetic sample playground | **Available** |
| OCR & Extraction | Browser-local Web Worker OCR (`Tesseract.js`), `PDF.js` page rasterization, grayscale/Otsu/integral adaptive thresholding, Laplacian blur scoring, normalized minor-unit field extraction, source bounding-box highlighting, and bounded Undo/Redo manual editing | **Available** |
| Verification Engine | Exact minor-unit arithmetic checks (tax-exclusive & tax-inclusive auto-detection, coupons/discounts, refunds, service charges, multi-component tax, rounding tolerance), `insufficient_data` guard, cross-document duplicate detection, and human confirmation tracking | **Available** |
| Export & Local History | Formula-injection-safe CSV, dependency-free OOXML Excel (`.xlsx`), and schema-versioned JSON exports, opt-in IndexedDB audit history, one-click Clear All Local Data, and downloadable sample receipts | **Available** |
| Transaction Reconciliation | CSV import, column mapping, exact minor-unit indexing, Levenshtein/Jaccard similarity, Top-K Min-Heap & 1-to-1 Hungarian bipartite matching, unmatched/split alerts & live DSA benchmark lab | **Available** |
| Full-Stack Services (Mode B) | FastAPI `/api/v1/audit/verify`, `/api/v1/feedback`, `/api/v1/benchmarks`, `/api/v1/models`, SQLAlchemy async + Alembic migrations (`PostgreSQL`/`SQLite`), Redis cache-aside & rate limits with fallback | **Available** |
| ML Research, RAG & Benchmarks (Mode C) | Merchant-disjoint corpus, Scikit-learn Platt calibration, PyTorch CNN (`ONNX Runtime`), PSI/KS drift monitoring, Top-K cosine RAG Q&A + LangGraph workflow & reproducible `/benchmarks` dashboard | **Available** |
| Agent Skill (`SKILL.md`) | Portable zero-dependency Python stdlib skill for Claude Code, Codex, Cursor, and tool-enabled agents | **Available** ([skills/prooflens-ai](skills/prooflens-ai/SKILL.md)) |
| Interactive Guided Tour & Security | Multi-route interactive Guided Tour, formula-safe `.xlsx`/CSV sanitizer, prompt-injection scrubbing, `0` prod npm vulnerabilities & automated GitHub Actions CI | **Available** |

---

## Technical Architecture

ProofLens AI separates three operating modes so the public browser application operates at `$0/month`, remains offline-capable, and never depends on backend server uptime:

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

### Engineering Documentation
- **System Design:** [HLD](docs/system-design/HLD.md) · [LLD](docs/system-design/LLD.md) · [Capacity Planning](docs/system-design/CAPACITY_PLANNING.md) · [Scalability](docs/system-design/SCALABILITY.md) · [Data Flow](docs/system-design/DATA_FLOW.md) · [Failure Handling](docs/system-design/FAILURE_HANDLING.md)
- **Software Architecture & ADRs:** [Architecture](docs/architecture/ARCHITECTURE.md) · [Module Boundaries](docs/architecture/MODULE_BOUNDARIES.md) · [API Contracts](docs/architecture/API_CONTRACTS.md) · [Error Handling](docs/architecture/ERROR_HANDLING.md) · [ADRs](docs/architecture/DECISION_INDEX.md)
- **Database, Redis & Security:** [ER Diagram](docs/database/ER_DIAGRAM.md) · [Schema](docs/database/SCHEMA.md) · [Indexing](docs/database/INDEXING.md) · [Redis Design](docs/architecture/REDIS_DESIGN.md) · [Threat Model](docs/security/THREAT_MODEL.md) · [Privacy Architecture](docs/security/PRIVACY_ARCHITECTURE.md)
- **UI/UX Design & Prototype:** [Design System](docs/design/DESIGN_SYSTEM.md) · [Wireframes](docs/design/WIREFRAMES.md) · [UI States & A11y](docs/design/UI_STATES_AND_A11Y.md) · [Synthetic Prototype](docs/design/prototype/index.html)

---

## Technology Stack

- **Frontend:** React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, Zod, Lucide Icons, Vitest, React Testing Library
- **Backend:** Python 3.10+, FastAPI, Pydantic v2, Uvicorn, HTTPX, Pytest, Ruff, MyPy
- **ML & Computer Vision:** Tesseract.js, PDF.js, OpenCV, Pandas, Scikit-learn, PyTorch, ONNX Runtime
- **Data & Infrastructure:** PostgreSQL, Redis, IndexedDB, Cloudflare Pages, GitHub Actions, Docker

---

## Privacy, Security & Financial Integrity

- **Local-First Default:** Documents in Mode A stay in browser memory by default; zero automatic cloud uploads or mandatory accounts.
- **Exact Monetary Arithmetic:** All financial calculations use currency-aware integer minor units or Python `Decimal`—never unguarded binary floating-point numbers.
- **Formula-Safe Exports & Untrusted Input Isolation:** Spreadsheet exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR), and backend JSON logs enforce a strict field allowlist (`SAFE_LOG_FIELDS`).
- **Security Policy:** See [SECURITY.md](SECURITY.md).

---

## Known Limitations

- Document scanning, OCR, verification, export, reconciliation, and ML benchmarks are under active development and not yet enabled in the live web interface.
- PostgreSQL and Redis runtime integrations are designed and scheduled ahead of full-stack mode release.

---

## Contributing & License

- **Roadmap:** [ROADMAP.md](ROADMAP.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **License:** [MIT License](LICENSE)

## Author

**Arth Kadiya**
- GitHub: https://github.com/arthist03
- Portfolio: https://arthkadiya.me/
