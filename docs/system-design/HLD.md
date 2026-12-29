# HLD.md — ProofLens AI High-Level System Design

> **Phase 1 System Design Deliverable** — Design only; zero application code implemented yet.

---

## 1. Architectural Philosophy & Requirements Mapping

ProofLens AI is designed as a **Browser-First, Zero-Mandatory-Backend Platform** with optional full-stack and offline research extensions.

| Requirement Group | Architectural Driver | System Component(s) |
| :--- | :--- | :--- |
| **FR-01..04, FR-06** (Scan, Verify, Export) | Must run locally at `$0/month` with zero login and zero document upload by default | Mode A SPA (`React` + `Web Workers` + `Tesseract.js` + `PDF.js` + `IndexedDB`) |
| **FR-05** (CSV Reconciliation) | Must handle `10`–`10,000+` rows smoothly without blocking UI | Browser Reconciliation Engine in Web Worker (and optional Mode B benchmark runner) |
| **FR-07** (Benchmarks & Feedback) | Public benchmarks must never depend on backend uptime; feedback must never collect doc payloads | Pre-built static JSON on CDN (`Cloudflare Pages`) + lightweight Mode B / Workers feedback API |
| **NFR Privacy & Security** | Raw financial documents must stay client-side by default; zero sensitive data in Redis or logs | Local-only Mode A default, strict API boundary schemas, redacted logging |
| **NFR Availability & Cost** | Mode A survives backend sleep/outages at `$0/month` | Global edge CDN hosting Mode A independently from Mode B |

---

## 2. Diagram 1 — System Context Diagram

```mermaid
flowchart TB
    User["End User (Freelancer / Bookkeeper / Student / Researcher)"]
    SampleDocs["Bundled Synthetic Sample Receipts & CSVs"]
    Cloudflare["Cloudflare Pages CDN (Static SPA + Benchmark JSON)"]
    ModeB["Optional Mode B Backend (FastAPI / Edge Feedback API)"]
    UserLLM["Optional User-Configured LLM / Local Ollama (Opt-in Only)"]
    Maintainer["ML Researcher / Maintainer (Mode C Offline Pipeline)"]

    User -->|"Loads app & sample data (HTTPS)"| Cloudflare
    User -->|"Drops local receipts / PDFs / Bank CSV (Stays in Browser)"| User
    SampleDocs -->|"Served as static assets"| Cloudflare
    User -->|"Optional anonymous rating & error category"| ModeB
    User -->|"Optional user-approved Q&A / VLM call"| UserLLM
    Maintainer -->|"Publishes versioned ONNX weights & benchmark reports"| Cloudflare
```

---

## 3. Diagram 2 — High-Level Architecture (Three-Mode Separation)

```mermaid
flowchart LR
    subgraph ModeA["Mode A: Public Free Browser App ($0/mo, Always Available)"]
        UI["React + TypeScript SPA"]
        Queue["Upload & Job Queue Controller"]
        Worker["Web Worker Pool (CV + Tesseract.js + PDF.js)"]
        Verify["Exact Monetary Verification & Reconciliation"]
        Export["Formula-Safe Exporter (CSV / XLSX / JSON)"]
        IDB["IndexedDB (Opt-in Local History)"]
        ONNXWeb["ONNX Runtime Web (Phase 18+ Calibrated Models)"]

        UI --> Queue --> Worker --> Verify --> Export
        Verify <--> IDB
        ONNXWeb --> Verify
    end

    subgraph ModeB["Mode B: Optional Full-Stack / Self-Hosted"]
        Gateway["FastAPI REST API (or Cloudflare Worker)"]
        PG["PostgreSQL (Metadata, Feedback, Benchmarks)"]
        Redis["Redis (Cache-Aside, Rate Limits, Job State)"]
        BgWorker["Optional Async Worker (Heavy OCR / VLM / LangGraph)"]

        Gateway --> PG
        Gateway --> Redis
        Gateway --> BgWorker
    end

    subgraph ModeC["Mode C: Offline Research & Benchmarking"]
        Synth["Synthetic Invoice Generator + Public Datasets"]
        Train["Scikit-learn / PyTorch Training & Calibration"]
        Eval["Reproducible Benchmark & Ablation Runner"]
        Artifacts["Versioned Model Cards + Benchmark JSON + ONNX"]

        Synth --> Train --> Eval --> Artifacts
    end

    UI -.->|"Optional: Fetch live benchmarks / submit anonymous feedback"| Gateway
    Artifacts -->|"Static deploy via GitHub Actions"| UI
    Artifacts -->|"Model metadata & eval runs"| PG
```

---

## 4. Mode Boundaries, API Boundaries & External Integrations

### 4.1 Hard Boundary Rules
1. **Mode A -> Mode B Boundary:**
   - **Default (Local-Only Mode):** `0` document bytes cross this boundary. Only optional anonymous feedback (`rating`, `category`, `optional_comment`, `app_version`), public benchmark queries, or static asset fetches occur.
   - **Opt-In Server Mode (Self-Hosted / Mode B):** Only triggered when the user explicitly toggles server-assisted processing or self-hosts Mode B.
2. **External Integrations (Strictly Optional):**
   - **Zero mandatory third-party APIs** for core scanning, OCR, verification, reconciliation, or export.
   - **Optional User-Supplied LLM / Local Ollama (Phase 20+):** Runs only with explicit user configuration and strict prompt-isolation of untrusted OCR text.
   - **GitHub Actions CI/CD:** Builds static bundles, runs tests/linters/benchmark checks, and deploys static artifacts.

---

## 5. Deployment Options & Cost Estimation Summary

### 5.1 Deployment Topologies
- **Topology 1 (Public Free Production — Mode A + Lightweight Feedback):**
  - Static SPA + pre-built benchmark JSON + sample fixtures on **Cloudflare Pages** (`$0/month`, unlimited static bandwidth, global CDN).
  - Lightweight anonymous feedback endpoint on **Cloudflare Workers + D1** (`$0/month` within 100k req/day & 100k writes/day) OR Mode B optional backend.
- **Topology 2 (Self-Hosted Full-Stack — Mode B):**
  - Single Docker Compose stack (`frontend` Nginx/static + `backend` FastAPI + `postgres` + `redis`) on user workstation or VPS.
- **Topology 3 (Free Cloud Demo for Mode B — Optional):**
  - FastAPI on Hugging Face Spaces / Render Free (accepting 15-min/48-h sleep behavior) + **Neon Free PostgreSQL** (`1 GB`, no 30-day wipe) + **Upstash Free Redis** (`250 MB`, `500k` cmds/month).

### 5.2 Diagram 3 — Deployment Architecture

```mermaid
flowchart TB
    Browser["User Browser (Mode A Execution Engine)"]
    CFCDN["Cloudflare Pages Edge CDN (Static React App + WASM + Benchmarks JSON)"]
    CFWorker["Cloudflare Worker / Optional FastAPI Endpoint"]
    D1orNeon["Cloudflare D1 / Neon PostgreSQL (Feedback & Benchmark Metadata)"]
    Upstash["Upstash Redis (Rate Limiting & Benchmark Cache)"]
    GHA["GitHub Actions (CI Tests, Build, Benchmark Artifacts)"]

    GHA -->|"Deploys static dist/ + benchmarks.json"| CFCDN
    Browser -->|"HTTPS (Cached at Edge)"| CFCDN
    Browser -.->|"Optional POST /api/v1/feedback"| CFWorker
    CFWorker --> Upstash
    CFWorker --> D1orNeon
```

---

## 6. High-Level Observability & Maintainability Plan

- **Mode A (Client-Side):** Non-invasive local diagnostics panel (OCR stage timings, image quality score, worker memory reset events) stored only in-memory or user-cleared IndexedDB; zero third-party tracking pixels.
- **Mode B (Backend):** Structured JSON logs (`request_id`, `route`, `status_code`, `latency_ms`, `cache_hit`) with **strict field redaction**—never logging uploaded files, merchant names, totals, or CSV contents.
- **Maintainability:** Modular monolith backend (`FastAPI`) + feature-sliced frontend (`React` + `TypeScript`) sharing canonical JSON contracts defined in Phase 2.
