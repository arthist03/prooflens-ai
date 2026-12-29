# LLD.md — ProofLens AI Low-Level System Design

> **Phase 1 System Design Deliverable** — Component internals, storage/caching/queue design, and ML/inference pipelines.

---

## 1. Diagram 4 — Component Architecture (Mode A + Mode B)

```mermaid
flowchart TB
    subgraph Frontend["Frontend SPA (React + TypeScript)"]
        Pages["Pages: Home / Scan / Reconcile / Benchmarks / Feedback"]
        State["Client State (Queue State Machine + Undo/Redo Stacks)"]
        StorageAdapter["IndexedDB Consent Adapter (Opt-In History + Wipe All)"]
        ExportMod["Formula-Safe Exporter (CSV / XLSX / JSON)"]
        WorkerMgr["Worker Pool Manager (Cancellation + Timeout + Memory Reset)"]

        Pages --> State
        State --> WorkerMgr
        State --> StorageAdapter
        State --> ExportMod
    end

    subgraph Workers["Browser Web Workers (Off-Main-Thread)"]
        PDFProc["PDF.js Page Rasterizer"]
        CVProc["Canvas/Grayscale/Otsu/Laplacian Preprocessor"]
        OCRProc["Tesseract.js WASM OCR Engine"]
        Parser["Structured Field & BBox Extractor"]
        Verifier["Exact Minor-Unit Monetary Verifier"]
        Reconciler["Indexed & Bipartite CSV Reconciler"]

        PDFProc --> CVProc --> OCRProc --> Parser --> Verifier
        Verifier --> Reconciler
    end

    subgraph Backend["Optional Mode B (FastAPI Modular Monolith)"]
        APIRouter["API v1 Routers (/health, /benchmarks, /feedback, /jobs)"]
        RateLimit["Redis Sliding-Window Limiter"]
        CacheLayer["Cache-Aside Service (Benchmarks & Model Metadata)"]
        JobCoord["Async Job Coordinator (Idempotency Key + Retry Policy)"]
        DBRepo["SQLAlchemy Async Repositories (PostgreSQL)"]

        APIRouter --> RateLimit --> CacheLayer --> DBRepo
        APIRouter --> JobCoord --> DBRepo
    end

    WorkerMgr <-->|"Typed PostMessage + Transferable ImageData"| Workers
    Pages -.->|"Optional HTTPS JSON"| APIRouter
```

---

## 2. Client-Side vs Server-Side Inference Strategy

| Dimension | Client-Side Inference (Mode A Default) | Server-Side Inference (Mode B Optional) |
| :--- | :--- | :--- |
| **Execution Runtime** | Web Workers + WebAssembly (`Tesseract.js`, `ONNX Runtime Web`) | Python (`OpenCV`, `Scikit-learn`, `PyTorch`, optional VLM/LangGraph) |
| **Privacy** | `100%` local; zero document bytes leave browser | Requires explicit opt-in upload over TLS; ephemeral temp storage only |
| **Cost at Scale** | `$0` compute cost to host (scales with users' CPUs) | Scales linearly with server CPU/RAM (`$0` free tier saturates quickly) |
| **Cold Start / Limits** | First visit downloads WASM/traineddata (~4–15 MB cached by browser); capped by browser RAM | Server cold starts on free tiers (15–60s); suitable for batch jobs or VLM comparisons |
| **Use Cases** | Primary OCR, preprocessing, deterministic extraction, ONNX reliability scoring, CSV matching | Optional heavy PDFs, server benchmark reproduction, optional VLM/RAG comparison |

---

## 3. Storage Strategy

| Data Category | Storage Target | Persistence & Retention | Encryption / Privacy Rule |
| :--- | :--- | :--- | :--- |
| **Active Scan Session** | Browser Memory (`React` state / `ArrayBuffer`) | Ephemeral (cleared on tab close or item removal) | Never leaves browser unless user exports or opts into Mode B |
| **Opt-In Scan History** | Browser `IndexedDB` | Stored only after explicit user consent toggle; deleted immediately via "Clear All Local Data" | Origin-isolated; stores structured results + optional compressed preview if enabled |
| **Sample Documents & Benchmarks** | Static CDN Assets (`public/samples/`, `benchmarks.json`) | Immutable versioned build assets | 100% synthetic or permissively licensed public data only |
| **Anonymous Feedback (Mode B)** | PostgreSQL / Cloudflare D1 (`feedback` table) | Retained for product triage; zero PII/email/document payloads | Strict schema rejects unexpected fields; comments length-capped & sanitized |
| **Model Metadata & Eval Runs (Mode B)** | PostgreSQL (`model_versions`, `evaluation_runs`, `evaluation_metrics`) | Permanent versioned audit trail | Contains aggregate metrics only, never raw private files |
| **Temporary Uploaded Files (Mode B Opt-In)** | Ephemeral OS temp directory (scoped per `job_id`) | Deleted in `try/finally` immediately upon job completion/failure | Never written to Redis, logs, or shared object storage |

---

## 4. Caching Strategy & Redis Design

### 4.1 Diagram 5 — Redis Caching Flow (Cache-Aside + Graceful Degradation)

```mermaid
flowchart TD
    Req["GET /api/v1/benchmarks"] --> CheckRedis{"Redis Available?"}
    CheckRedis -->|"No (Connection Error / Timeout)"| FallbackDB["Query PostgreSQL Directly (Degraded Mode)"]
    CheckRedis -->|"Yes"| CacheGet["GET prooflens:v1:benchmarks:summary"]
    CacheGet -->|"Cache Hit"| ReturnCached["Return Cached JSON (Header X-Cache: HIT)"]
    CacheGet -->|"Cache Miss"| StampedeLock{"Acquire Short Mutex / Singleflight?"}
    StampedeLock -->|"Acquired"| QueryPG["Query PostgreSQL + Serialize JSON"]
    QueryPG --> SetRedis["SETEX key TTL=300s"]
    SetRedis --> ReturnFresh["Return Fresh JSON (Header X-Cache: MISS)"]
    FallbackDB --> ReturnDegraded["Return Fresh JSON (Header X-Cache: BYPASS)"]
```

### 4.2 Redis Rules
- **Versioned Keys:** `prooflens:v{schema}:...` prevents deserialization bugs across deploys.
- **Strict TTLs:** Benchmark summaries (`300s`), model metadata (`600s`), rate-limit windows (`60s`), job status (`3600s`).
- **Negative Caching:** Cache `404` / empty benchmark IDs briefly (`30s`) to prevent repeated DB misses.
- **Zero-Sensitive-Data Invariant:** Never store receipt text, merchant names, amounts, or CSV rows in Redis.

---

## 5. Queue Strategy (Mode A & Mode B)

- **Mode A (Browser Bounded Queue):**
  - FIFO queue processes `1`–`2` documents concurrently (based on `navigator.hardwareConcurrency`, capped at `2` workers to stay under browser RAM limits).
  - Supports **cancellation** (`AbortController` / `worker.terminate()` + fresh worker respawn) and **explicit retry** on individual failed documents.
- **Mode B (Optional Async Jobs):**
  - Lightweight FastAPI `BackgroundTasks` or Redis-backed queue (List/Stream) for long-running benchmark/optional document jobs, with **bounded queue depth** (`MAX_QUEUE_DEPTH`) returning `429` / `503` backpressure when saturated.

---

## 6. Diagram 6 — ML Training Pipeline (Mode C)

```mermaid
flowchart LR
    Gen["Synthetic Generator + Licensed Public Datasets"] --> Split["Group-Aware Split (No Merchant/Template Leakage)"]
    Split --> TrainSet["Train / Val Splits"]
    Split --> Holdout["Untouched Held-Out Test Set"]
    TrainSet --> Feat["Feature Engineering (OCR Conf, Blur, Brightness, Arithmetic Flags)"]
    Feat --> Models["Baselines -> Logistic Regression -> Random Forest -> GBDT / Lightweight CNN"]
    Models --> Calib["Probability Calibration (Platt / Isotonic on Val Split)"]
    Calib --> Eval["Evaluate Brier, ECE, Selective Accuracy, F1 on Held-Out Set"]
    Eval --> Export["Export ONNX + Model Card + Versioned Benchmark JSON"]
```

---

## 7. Diagram 7 — Inference Pipeline (Deterministic + ML + Optional GenAI)

```mermaid
flowchart LR
    Img["Input Image / PDF Page"] --> Qual["Quality Gate (Blur Variance + Brightness)"]
    Qual --> Prep["Preprocess (Grayscale + Resize + Threshold + Denoise)"]
    Prep --> OCR["OCR Engine (Text + Word Bounding Boxes + Raw Conf)"]
    OCR --> Extract["Deterministic Parser (Fields + Line Items + Coords)"]
    Extract --> Math["Exact Minor-Unit Arithmetic Verifier"]
    Math --> CalibScore["Optional Calibrated ML Reliability Model (ONNX)"]
    CalibScore --> Decision{"Confidence >= Review Threshold?"}
    Decision -->|"Yes"| Ready["Ready for Export (Show Evidence Boxes)"]
    Decision -->|"No"| Flag["Highlight Uncertain Fields for Human Review"]
```
