# REPOSITORY_STRUCTURE.md — Monorepo Layout & Hygiene

> **Phase 2 Software Architecture Deliverable** — Target folder structure created progressively only when each phase requires it (no empty placeholder bloat).

---

## 1. Planned Repository Tree

```text
prooflens-ai/
├── frontend/                     # Mode A & UI (Phase 5+)
│   ├── public/
│   │   └── samples/              # Synthetic sample receipts & CSVs (Phase 6/10)
│   ├── src/
│   │   ├── components/           # Reusable accessible UI primitives
│   │   ├── domain/               # Pure TS logic: minor-unit math, verification, reconciliation
│   │   ├── features/             # Feature slices: scanner, reconciliation, benchmarks, feedback
│   │   ├── hooks/                # React hooks & state machines
│   │   ├── pages/                # Route-level pages
│   │   ├── services/             # Worker pool manager, IndexedDB adapter, safe exporter, API client
│   │   ├── types/                # Canonical TS types & Zod schemas
│   │   ├── workers/              # Web Workers (PDF.js, CV preprocess, Tesseract.js, ONNX Web)
│   │   └── tests/                # Vitest unit/component tests
│   └── package.json
│
├── backend/                      # Optional Mode B FastAPI Modular Monolith (Phase 5, 12+)
│   ├── app/
│   │   ├── api/v1/               # Versioned FastAPI routers
│   │   ├── core/                 # Settings, structured logging, security headers, exceptions
│   │   ├── models/               # SQLAlchemy ORM models (Phase 13)
│   │   ├── schemas/              # Pydantic v2 DTOs
│   │   ├── services/             # Business logic & cache coordination
│   │   ├── repositories/         # PostgreSQL async repositories
│   │   ├── cache/                # Redis client, fail-open wrapper, rate limiter (Phase 14)
│   │   └── main.py
│   ├── migrations/               # Alembic migrations (Phase 13)
│   ├── tests/                    # Pytest unit/integration/contract suites
│   └── pyproject.toml
│
├── ml/                           # Mode C ML/DL/GenAI/MLOps Pipelines (Phase 16–22)
│   ├── datasets/                 # Synthetic document generator & split validation
│   ├── features/                 # Tabular feature extraction
│   ├── training/                 # Sklearn & PyTorch trainers + calibration
│   ├── evaluation/               # Metrics (CER/WER, F1, Brier, ECE)
│   ├── inference/                # ONNX export & optional RAG/LangGraph workflows
│   └── model_cards/              # Transparent model cards
│
├── benchmarks/                   # Versioned reproducible benchmarks (Phase 19+)
│   ├── experiments/
│   ├── results/
│   └── reports/
│
├── shared/                       # Cross-language schema definitions & synthetic fixtures
│   ├── schemas/
│   └── fixtures/
│
├── tests/                        # Cross-stack E2E (Playwright), performance & security tests
│   ├── e2e/
│   └── performance/
│
├── infrastructure/               # Dockerfiles, docker-compose.yml, Cloudflare deploy config
│   ├── docker/
│   └── deployment/
│
├── docs/                         # Technical documentation (public vs local-only enforced via .gitignore)
│   ├── adr/                      # Architecture Decision Records (Phase 2)
│   ├── algorithms/               # Complexity & performance reports
│   ├── architecture/             # Phase 2 architecture & contracts
│   ├── database/                 # Phase 3 DB schema, ER & indexing docs
│   ├── planning/                 # Phase 0 planning docs
│   ├── research/                 # Phase 16–22 research reports
│   ├── security/                 # Phase 3 threat model & privacy docs
│   ├── system-design/            # Phase 1 HLD/LLD/capacity docs
│   └── testing/                  # Test strategy & feature matrix
│
├── .github/workflows/            # GitHub Actions CI/CD (Phase 5, 25)
├── .env.example
├── .gitignore                    # Excludes personal docs/learning/, docs/interview/, docs/phases/, AGENTS.md, PROJECT_STATE.md, BUG_TRACKER.md, .env
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── ROADMAP.md
└── SECURITY.md
```

---

## 2. Public GitHub vs. Local-Only Boundary (`.gitignore` Plan)

Per project rules, before our first `git init` and Phase 5 push to `https://github.com/arthist03/prooflens-ai.git`, `.gitignore` will exclude personal/internal workspace files (`docs/learning/`, `docs/interview/`, `docs/phases/`, `AGENTS.md`, `PROJECT_STATE.md`, `docs/testing/BUG_TRACKER.md`, `.env`, `node_modules/`, `.venv/`) so the public GitHub repo stays strictly professional and clean.
