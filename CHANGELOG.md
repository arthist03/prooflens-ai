# CHANGELOG.md

All notable changes to **ProofLens AI** will be documented in this file.
Format inspired by [Keep a Changelog](https://keepachangelog.com/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

### Phase 5 — Development Environment and Foundation (2026-12-29)
- **Added** `frontend/` foundation (Vite, React 18, TypeScript strict, Tailwind CSS, React Router, Zod, ESLint, Vitest + React Testing Library) with accessible `AppShell`, Light/Dark theme persistence, and foundation routes.
- **Added** `backend/` foundation (FastAPI, Pydantic Settings, `uv`, Ruff, MyPy strict, Pytest) with `/api/v1/health/live`, `/api/v1/health/ready`, canonical `ErrorResponse` handlers, `Content-Length` max-size guard (`413`), and allowlist-redacted JSON logging.
- **Added** `.github/workflows/ci.yml`, `infrastructure/docker/` Dockerfiles & Compose, `.env.example` templates, `LICENSE` (MIT), and `.gitignore`.
- **Added** Phase 5 technical report (`docs/phases/PHASE_05_DEVELOPMENT_ENVIRONMENT_AND_FOUNDATION.md`) and personal learning guide (`docs/learning/PHASE_05_LEARN_WITH_ARTH.md`).

### Phase 4 — UI/UX Design and Prototype (2026-12-29)
- **Added** UI/UX specifications under `docs/design/`: `DESIGN_SYSTEM.md`, `WIREFRAMES.md`, and `UI_STATES_AND_A11Y.md`.
- **Added** self-contained interactive synthetic prototype (`docs/design/prototype/index.html`) supporting Light/Dark themes, Scan + bbox highlighting + live minor-unit math, all mandatory UI states, Reconciliation preview, Synthetic Benchmarks table, Documentation view, Anonymous Feedback form, and responsive mobile drawer.
- **Added** Phase 4 technical report (`docs/phases/PHASE_04_UI_UX_DESIGN_AND_PROTOTYPE.md`) and personal learning guide (`docs/learning/PHASE_04_LEARN_WITH_ARTH.md`).

### Phase 3 — Database, Redis and Security Design (2026-12-29)
- **Added** PostgreSQL database design suite under `docs/database/`: `ER_DIAGRAM.md`, `SCHEMA.md`, `INDEXING.md`, `QUERY_OPTIMIZATION.md`, and `DATA_RETENTION.md` (with database necessity review confirming zero DB dependency for Mode A).
- **Added** Redis design specification (`docs/architecture/REDIS_DESIGN.md`) defining versioned keys, TTLs, `<= 500 ms` fail-open timeouts, eviction policy, and zero-sensitive-data rules.
- **Added** defensive security & privacy suite under `docs/security/`: `THREAT_MODEL.md` (12 STRIDE surfaces), `PRIVACY_ARCHITECTURE.md`, `DATA_FLOW.md` (CSP & formula-injection rules), `SECURITY_CHECKLIST.md`, and `SECURITY_REVIEW.md`.
- **Added** Phase 3 technical report (`docs/phases/PHASE_03_DATABASE_REDIS_AND_SECURITY_DESIGN.md`) and personal learning guide (`docs/learning/PHASE_03_LEARN_WITH_ARTH.md`).

### Phase 2 — Software Architecture (2026-12-29)
- **Added** software architecture suite under `docs/architecture/`: `ARCHITECTURE.md`, `MODULE_BOUNDARIES.md`, `API_CONTRACTS.md`, `ERROR_HANDLING.md`, `REPOSITORY_STRUCTURE.md`, and `TECH_STACK_COMPARISON.md`.
- **Added** 10 Architecture Decision Records (`ADR-001` through `ADR-010`) under `docs/adr/` covering frontend, backend modular monolith, OCR, local-first privacy, PostgreSQL/D1, Redis, ML/ONNX deployment, free hosting, integrity/security invariants, and testing strategy.
- **Added** Phase 2 technical report (`docs/phases/PHASE_02_SOFTWARE_ARCHITECTURE.md`) and personal learning guide (`docs/learning/PHASE_02_LEARN_WITH_ARTH.md`).

### Phase 1 — System Design (2026-12-29)
- **Added** complete system design suite under `docs/system-design/`: `HLD.md`, `LLD.md`, `DATA_FLOW.md`, `CAPACITY_PLANNING.md`, `SCALABILITY.md`, and `FAILURE_HANDLING.md`.
- **Added** all 11 architecture/sequence/pipeline Mermaid diagrams (System Context, HLD, Deployment, Component, Redis Caching Flow, ML Training, Inference, Document Processing Sequence, Reconciliation Sequence, Feedback Sequence, and Failure Recovery).
- **Added** capacity projections with explicitly labeled assumptions for `10`, `100`, `1,000`, `10,000`, and `100,000` daily users.
- **Added** Phase 1 technical report (`docs/phases/PHASE_01_SYSTEM_DESIGN.md`) and personal learning guide (`docs/learning/PHASE_01_LEARN_WITH_ARTH.md`).

### Phase 0 — Repository Audit and Project Planning (2026-12-29)
- **Added** workspace & tool audit confirming empty project directory, available toolchains (`node v24.19.0`, `npm 11.8.0`, `python 3.10.11`, `uv 0.11.8`, `git 2.46.0`), missing tools (`docker`, `pnpm`, `gh`, `rg`), and parent-directory `.git` hazard.
- **Added** core governance and tracking files: `AGENTS.md`, `README.md`, `PROJECT_STATE.md`, `ROADMAP.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md`.
- **Added** Phase 0 planning suite under `docs/planning/`: `MASTER_PLAN.md`, `PRODUCT_REQUIREMENTS.md`, `COMPETITOR_ANALYSIS.md`, `USER_STORIES.md`, `MVP_SCOPE.md`, `ACCEPTANCE_CRITERIA.md`, `RISK_REGISTER.md`, `COST_ANALYSIS.md`.
- **Added** permanent living indexes: `docs/learning/LEARNING_INDEX.md`, `docs/testing/FEATURE_MATRIX.md`, `docs/testing/BUG_TRACKER.md`, `docs/testing/TEST_STRATEGY.md`, `docs/algorithms/ALGORITHM_INDEX.md`, `docs/architecture/DECISION_INDEX.md`.
- **Added** Phase 0 technical report (`docs/phases/PHASE_00_REPOSITORY_AUDIT_AND_PLANNING.md`) and personal learning guide (`docs/learning/PHASE_00_LEARN_WITH_ARTH.md`).
