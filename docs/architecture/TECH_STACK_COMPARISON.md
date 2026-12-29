# TECH_STACK_COMPARISON.md — Detailed Technology Evaluation

> **Phase 2 Software Architecture Deliverable** — Comparing viable alternatives across every layer before locking choices in `docs/adr/`.

---

## 1. Frontend Stack

| Category | Chosen Option | Alternatives Evaluated | Decision Rationale |
| :--- | :--- | :--- | :--- |
| **UI Framework** | **React 18+ + TypeScript (Strict)** | Next.js, SvelteKit, Vue 3 | ProofLens AI Mode A is a pure client-side static SPA (no SSR server cost or Node runtime needed); React + TS has unmatched hiring/ecosystem fit and strong Web Worker/Canvas library support. |
| **Build Tool** | **Vite** | Webpack, Turbopack/Next.js | Sub-second HMR, clean ESM Web Worker bundling (`new Worker(..., { type: 'module' })`), straightforward static `dist/` output for Cloudflare Pages. |
| **Styling & Icons** | **Tailwind CSS + Lucide Icons** | Material UI, Chakra UI, CSS Modules | Utility-first tokens map cleanly to our light/dark palette (`#F8FAFC` / `#0B1120`) without heavy runtime CSS-in-JS overhead. |
| **Validation** | **Zod** | Yup, Ajv, manual `if` checks | Type inference directly into TypeScript types (`z.infer<typeof Schema>`), catches malformed CSV/API payloads at boundaries. |
| **Local Storage** | **IndexedDB (via lightweight wrapper)** | `localStorage`, SQLite WASM | `localStorage` is synchronous and capped at `~5 MB`; `IndexedDB` is async, supports larger binary/structured history, and clears cleanly. |

---

## 2. Browser OCR, PDF & Computer Vision

| Category | Chosen Option | Alternatives Evaluated | Decision Rationale |
| :--- | :--- | :--- | :--- |
| **Browser OCR** | **Tesseract.js (WASM in Web Worker)** | Cloud OCR APIs (Textract/Google Vision), PaddleOCR JS | Zero API cost, offline-capable, 100% private client-side execution, exposes word-level bounding boxes and confidence scores. |
| **PDF Rendering** | **PDF.js** | Server-side `pdf2image` / `PyMuPDF` | Renders PDF pages to `<canvas>` locally in browser without uploading documents. |
| **Mode C Server OCR Benchmarks** | **Tesseract + PaddleOCR / EasyOCR** | Commercial APIs only | Lets Mode C compare classic vs deep layout OCR reproducibly at `$0` license cost. |

---

## 3. Backend, Database & Caching (Mode B)

| Category | Chosen Option | Alternatives Evaluated | Decision Rationale |
| :--- | :--- | :--- | :--- |
| **Web Framework** | **FastAPI (Python 3.10+)** | Django, Flask, Express/NestJS | Native async I/O, automatic OpenAPI docs, Pydantic v2 strict validation, shares Python runtime with ML/CV code. |
| **ORM & Migrations** | **SQLAlchemy 2.0 (Async) + Alembic** | Prisma, Tortoise ORM, raw SQL | Industry-standard SQL control, explicit migration history, exact `NUMERIC` column mapping, easy `EXPLAIN ANALYZE` inspection. |
| **Database** | **PostgreSQL (Docker / Neon Free) + D1 option** | MongoDB, MySQL, SQLite-only | Relational integrity (FKs, CHECK constraints), exact `NUMERIC(19,4)`, rich B-Tree/GIN indexing. |
| **Cache & Rate Limit** | **Redis (Docker / Upstash Free)** | Memcached, in-memory `dict` | Rich structures (Hashes, Sorted Sets, TTLs), atomic counters for rate limiting, graceful fail-open capability. |

---

## 4. Machine Learning & Testing

| Category | Chosen Option | Alternatives Evaluated | Decision Rationale |
| :--- | :--- | :--- | :--- |
| **Tabular & Calibration** | **Scikit-learn + Pandas + NumPy** | Deep neural nets only | Interpretable baselines (Logistic Regression, Random Forest, GBDT) with built-in Platt/isotonic calibration (`CalibratedClassifierCV`). |
| **DL & Browser Inference** | **PyTorch -> ONNX -> ONNX Runtime Web** | TensorFlow.js | Train cleanly in PyTorch (Mode C), export compact `.onnx` model, run locally in browser (Mode A) with zero Python server needed. |
| **Testing** | **Vitest + RTL + Playwright + Pytest + Hypothesis** | Jest only, manual QA | Fast unit/property testing in both TS & Python + real headless browser E2E and accessibility (`axe-core`) verification. |
