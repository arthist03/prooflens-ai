# MODULE_BOUNDARIES.md — Module Responsibilities & Dependency Direction

> **Phase 2 Software Architecture Deliverable** — Strict boundaries prevent circular dependencies and keep pure business logic testable without browsers, databases, or Redis.

---

## 1. Dependency Rule (Inward-Only)

```mermaid
flowchart LR
    UI["UI / API Transport Layer (React Pages / FastAPI Routers)"] --> App["Application Services & Hooks (Orchestration)"]
    App --> Domain["Pure Domain Core (Verification, Parsing, Reconciliation, Minor-Unit Math)"]
    App --> Ports["Interfaces / Ports (StoragePort, CachePort, OcrPort)"]
    Infra["Infrastructure Adapters (IndexedDB, Tesseract Worker, SQLAlchemy, Redis)"] --> Ports
```

**Golden Rule:** The **Pure Domain Core** has **zero imports** from React, DOM APIs, FastAPI, SQLAlchemy, or Redis. It operates solely on plain typed data structures and exact numbers (`Decimal` / integer minor units), making unit and property testing instantaneous.

---

## 2. Frontend Module Boundaries (`frontend/src/`)

| Module | Owns | May Depend On | Forbidden Dependencies |
| :--- | :--- | :--- | :--- |
| `domain/` (or pure `algorithms/` + `utils/`) | Monetary minor-unit math, verification rules, field normalization, reconciliation matching, CSV formula escaping | Standard JS/TS only | React, `window`, `document`, `IndexedDB`, `fetch` |
| `types/` & `schemas/` | Canonical DTOs & Zod validators matching `shared/schemas/` | `zod`, `domain/` types | UI components, network/storage |
| `workers/` | Web Worker entrypoints (`PDF.js`, Canvas preprocessing, `Tesseract.js`, `ONNX Runtime Web`) | `domain/`, `types/`, worker-safe libs | React DOM, `localStorage` |
| `services/` | Worker pool manager, `IndexedDB` consent storage adapter, optional Mode B HTTP client, safe file exporter | `types/`, `schemas/`, browser APIs | Direct React component trees |
| `stores/` / `hooks/` | Bounded job queue state machine, undo/redo stacks, theme & consent preferences | `services/`, `domain/`, `types/` | Direct SQL/raw worker globals |
| `components/` & `features/` & `pages/` | Accessible UI views (`Home`, `Scan`, `Reconcile`, `Benchmarks`, `Feedback`, `Docs`) | `hooks/`, `types/`, UI primitives | Direct `IndexedDB` calls, raw OCR parsing logic |

---

## 3. Backend Module Boundaries (`backend/app/`)

| Layer | Owns | May Depend On | Forbidden Dependencies |
| :--- | :--- | :--- | :--- |
| `api/v1/` | HTTP routing, Pydantic request/response serialization, status codes, dependency wiring | `schemas/`, `services/`, `core/` | Direct SQLAlchemy queries, raw Redis commands |
| `schemas/` | Pydantic v2 DTOs (`extra="forbid"`), pagination envelopes, `ErrorResponse` | `pydantic`, `core/` types | SQLAlchemy ORM models |
| `domain/` / `algorithms/` | Pure Python monetary verification (`Decimal`), reconciliation benchmarks, feature extraction | Standard library (`decimal`, `math`, `typing`) | FastAPI `Request`, SQLAlchemy `Session`, Redis |
| `services/` | Use-case orchestration, cache-aside coordination, idempotency checks, rate-limit checks | `domain/`, `repositories/` protocols, `cache/` protocols | HTTP `Request`/`Response` objects |
| `repositories/` | PostgreSQL queries via SQLAlchemy async sessions | `models/`, `core/db` | Business workflow orchestration, HTTP errors |
| `cache/` | Redis connection pool, `<=500ms` timeout wrappers, fail-open cache-aside helpers | `redis.asyncio`, `core/config` | PostgreSQL models |
| `models/` | SQLAlchemy ORM table definitions | `sqlalchemy` | FastAPI, Pydantic DTOs |

---

## 4. Testing Boundaries

| Test Suite | Allowed Dependencies | Forbidden Dependencies |
| :--- | :--- | :--- |
| **Domain Unit & Property Tests** | Pure `domain/` functions + synthetic fixtures | Browser DOM, network, Postgres, Redis |
| **Frontend Component & Worker Tests** | React Testing Library, mocked `Worker` / `fake-indexeddb` | Live Mode B server |
| **Backend Unit Tests** | `services/` + in-memory fake repositories & fake cache | Live Postgres/Redis network calls |
| **Backend Integration Tests** | FastAPI `TestClient`/`httpx`, real test PostgreSQL & Redis (or verified fallback) | Public production DBs |
| **E2E & Accessibility Tests** | Playwright + built SPA + synthetic documents | Real user financial data |
