# ARCHITECTURE.md — ProofLens AI Software Architecture

> **Phase 2 Software Architecture Deliverable** — Design only; zero implementation code yet.

---

## 1. Architectural Pattern Selection

ProofLens AI adopts a **Three-Mode Modular Monolith + Pure Domain Core** architecture:

- **Mode A (Frontend SPA):** Feature-sliced modular TypeScript architecture (`UI -> Hooks/State -> Pure Domain Core -> Worker/Storage Adapters`).
- **Mode B (Optional Backend):** **Layered Modular Monolith** in FastAPI (`API Routers -> Services -> Repositories -> Infrastructure Adapters`) with zero premature microservice splitting.
- **Mode C (Offline ML/Research):** Pipeline-oriented Python modules (`datasets -> features -> training -> calibration -> evaluation -> export`).

### 1.1 Modular Monolith vs. Microservices Comparison

| Criterion | Modular Monolith (Selected for Mode B) | Microservices |
| :--- | :--- | :--- |
| **Deployment Complexity** | Single FastAPI container + Postgres + Redis | Multiple services, service discovery, distributed tracing, network mesh |
| **Free-Tier Feasibility (`$0/mo`)** | Fits 1 free web container + 1 DB + 1 Redis | Exceeds free container/memory allowances immediately |
| **Latency & Transactions** | In-process Python calls (`<1 ms`), local ACID transactions | Network hops (`10–50 ms` each), Saga/2PC distributed consistency overhead |
| **Refactoring Speed** | Fast type-checked refactoring across modules | Cross-repo API versioning overhead |
| **Modularity** | Enforced via strict package boundaries & dependency inversion | Enforced via network boundaries |
| **When to Split Later** | Extract heavy VLM/OCR inference worker *only* if CPU/GPU load saturates web API | Needed at high multi-team scale |

**Decision:** Build Mode B as a **Modular Monolith** with clean internal module interfaces so an optional heavy worker can be extracted later without rewriting domain logic.

---

## 2. Design Patterns Used (Only Where They Solve Real Problems)

| Pattern | Concrete Problem Solved in ProofLens AI | Where Applied |
| :--- | :--- | :--- |
| **Separation of Concerns** | Keeps React UI free of OCR/math logic and FastAPI routes free of SQL | Pure domain modules (`verification`, `reconciliation`) + layered backend |
| **Dependency Injection (DI)** | Allows testing services with fake repositories/Redis without live DBs | FastAPI `Depends(...)` + typed adapter injection in frontend workers |
| **Repository Pattern** | Isolates SQLAlchemy queries from business logic and enables unit mocks | `backend/app/repositories/*` |
| **Service Layer Pattern** | Coordinates multi-step transactions, caching, and business rules | `backend/app/services/*` |
| **Adapter Pattern** | Abstracts browser storage (`IndexedDB`), OCR engines (`Tesseract.js` vs Python `PaddleOCR`), and optional LLM providers behind stable interfaces | `frontend/src/services/storage/`, `backend/app/adapters/` |
| **Strategy Pattern** | Swaps reconciliation algorithms (`brute_force`, `indexed_window`, `bipartite_hungarian`) and OCR preprocessors (`none`, `otsu`, `adaptive`) cleanly | `reconciliation/` & `preprocessing/` |
| **State Machine** | Prevents invalid UI transitions (e.g., exporting while OCR is cancelled or mid-write) | Document job lifecycle (`idle -> queued -> preprocessing -> ocr -> extracted -> verified | error | cancelled`) |
| **Observer / Event Emitter** | Streams non-blocking Web Worker progress (`0%..100%`) to React UI | Typed `postMessage` progress events |
| **Factory Pattern (Minimal)** | Instantiates the right exporter (`CsvExporter`, `XlsxExporter`, `JsonExporter`) or optional LLM adapter from config | Export & LLM provider selection |

*We explicitly avoid abstract-factory-of-factories bloat, global singletons with hidden mutable state, and unnecessary message buses.*

---

## 3. Domain Models vs. DTOs

- **Domain Models:** Pure business structures carrying invariants (e.g., `MoneyMinorUnits(amount: int, currency: CurrencyCode)`, `VerifiedInvoice`, `ReconciliationCandidate`). They never depend on HTTP frameworks, React, or SQLAlchemy ORM classes.
- **DTOs (Data Transfer Objects):** Boundary schemas (`Zod` in TypeScript, `Pydantic v2` in Python) responsible solely for serialization, strict validation (`extra="forbid"`), and API/JSON shape compatibility.

---

## 4. SOLID Principles Applied Pragmatically

- **S (Single Responsibility):** `MonetaryVerifier` verifies totals; `CsvSafeExporter` formats & escapes cells; `OcrWorkerClient` manages worker lifecycle.
- **O (Open/Closed):** New export formats or reconciliation scoring strategies implement an interface without editing UI components.
- **L (Liskov Substitution):** Any `StorageAdapter` (in-memory mock for tests or `IndexedDBAdapter` in browser) satisfies the same contract.
- **I (Interface Segregation):** Split `BenchmarkReader` from `FeedbackWriter` rather than forcing one giant `BackendClient` interface.
- **D (Dependency Inversion):** High-level services depend on protocols/interfaces (`CachePort`, `BenchmarkRepoPort`), not concrete Redis/SQLAlchemy drivers.

---

## 5. Configuration, Logging, Dependency Management & Code Conventions

### 5.1 Configuration Strategy
- **Zero hardcoded secrets or URLs.**
- Backend loads typed `pydantic-settings` (`BaseSettings`) from `.env` / environment variables with explicit defaults for local dev and fail-fast validation on invalid production values.
- Frontend reads compile-time `import.meta.env.VITE_*` public config only (never secrets, never DB strings).

### 5.2 Logging Strategy
- **Structured JSON logs** in Mode B containing: `timestamp`, `level`, `request_id`, `route`, `method`, `status_code`, `latency_ms`, `cache_status`.
- **Redaction Middleware / Allowlist:** Never log request bodies on document/CSV routes, Authorization headers, IP addresses unhashed, or extracted receipt values.
- **Client-side:** No third-party telemetry SDKs; debug stage timings only inside optional in-memory diagnostics view.

### 5.3 Dependency Management & Conventions
- **Frontend:** `npm` (or `pnpm` if installed) with lockfile (`package-lock.json`), TypeScript `strict: true`, ESLint + Prettier, Vitest.
- **Backend & ML:** `uv` + `pyproject.toml` + `uv.lock`, Python `3.10+`, `ruff` (lint + format), `mypy` / `pyright` strict type checking, `pytest`.
- **Naming:** `camelCase` variables/functions and `PascalCase` components/types in TypeScript; `snake_case` functions/modules and `PascalCase` classes in Python; `UPPER_SNAKE_CASE` constants everywhere.
