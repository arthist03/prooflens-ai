# CHANGELOG.md

All notable changes to **ProofLens AI** will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

### ML Calibration, Deep Learning ONNX, RAG Q&A, LangGraph, Drift Monitoring & Guided Tour
- **Added** merchant-disjoint optical corpus builder (`ml/datasets/receipt_corpus.py`), Scikit-learn reliability calibration (`CalibratedClassifierCV`), and PyTorch `TinyReceiptCNN` exported to `ONNX Runtime`.
- **Added** reproducible ablation evaluation runner (`benchmarks/experiments/run_benchmarks.py`) connected directly to the live `/benchmarks` dashboard (`BenchmarksPage.tsx`) without fabricated numbers.
- **Added** Evidence-Grounded Document Q&A (`documentQa.ts`, `DocumentQaPanel.tsx`, `ml/rag/qa_engine.py`) with Top-K cosine retrieval (`ALG-09`) and deterministic integer arithmetic routing, plus typed LangGraph HITL verification workflow (`ml/agents/audit_workflow.py`) and PSI/KS drift monitoring (`ml/registry/drift_monitor.py`).
- **Added** smooth multi-route interactive **Guided Tour** (`GuidedTourOverlay.tsx`) replayable from the header, upgraded `DocsPage`, lazy-loaded Vite route chunks, updated `.github/workflows/ci.yml`, GitHub issue templates, and security review docs.

### FastAPI Services, Relational Persistence, Redis Cache & Feedback
- **Added** SQLAlchemy 2.0 async models & Alembic schema migrations (`feedback`, `model_versions`, `evaluation_runs`, `evaluation_metrics`, `processing_jobs`) supporting PostgreSQL and local SQLite with `Numeric(12, 6)` metrics, CHECK constraints, and composite indexes.
- **Added** `RedisCacheService` implementing versioned Cache-Aside with TTL jitter, non-blocking `SCAN` invalidation, atomic `INCR`/`EXPIRE` rate limiting (`429`), ephemeral job TTLs, and graceful bypass fallback (`0.123 ms` warm cache hit vs `3.628 ms` uncached DB baseline).
- **Added** `/api/v1/feedback`, `/api/v1/feedback/summary`, `/api/v1/benchmarks`, `/api/v1/models`, and `/api/v1/audit/verify` endpoints with credit-card sequence screening on comments and readiness probing.
- **Added** interactive `FeedbackPage` in the React frontend wired to Mode B API with automatic local draft fallback when offline.

### Transaction Reconciliation & Advanced DSA
- **Added** shared `AuditSessionProvider` linking scanned/audited receipts directly from `/scan` into `/reconcile` across routes.
- **Added** RFC-4180 bank statement CSV parser (`csvStatementParser.ts`) with heuristic & manual column mapping (`Date`, `Description`, signed `Amount` or `Debit`/`Credit`, `Currency`), POS noise cleaning, and refund sign normalization.
- **Added** indexed + 1-to-1 maximum-weight bipartite reconciliation matcher (`reconciliationEngine.ts`) combining exact amount buckets, sorted binary-search date windows, DP Levenshtein + Jaccard similarity, fixed-size Top-K Min-Heaps, and Kuhn-Munkres Hungarian assignment (`10,000` pairs in `108.24 ms`).
- **Added** interactive `ReconcilePage` with ambiguity resolution, unmatched charge money-leak reporting, split-payment detection, formula-safe CSV export, and a live in-browser Brute-Force vs Indexed+Hungarian benchmark table.

### Exports, Local History & Public Browser MVP
- **Added** formula-injection-safe spreadsheet and JSON exporters (`exportFormatter.ts`, `excelExporter.ts`) neutralizing leading `=`, `+`, `-`, `@`, tab, and CR triggers across CSV and multi-sheet OOXML Excel (`.xlsx`) downloads with zero third-party npm vulnerabilities (`0` vulns in `npm audit --omit=dev`).
- **Added** opt-in IndexedDB local audit history (`localHistoryStore.ts`, `LocalHistoryPanel.tsx`) defaulting OFF, plus one-click `"Clear all local data"`, downloadable synthetic sample receipts, and static Cloudflare Pages deployment readiness docs (`53` frontend + `5` backend tests passing).

### Arithmetic Verification & Duplicate Detection
- **Added** exact integer minor-unit audit engine (`verificationEngine.ts`) checking line-item arithmetic (`qty * unit_price`), line-item sum vs subtotal, multi-component tax consistency (`CGST`/`SGST`/`VAT`), tax-exclusive vs tax-inclusive auto-detection, discounts/coupons, refunds/credit notes, service charges, and configurable rounding tolerance.
- **Added** `insufficient_data` honesty guard refusing to declare balanced/discrepancy outcomes when subtotal/line items or total are absent, plus explicit review-assistance disclaimer.
- **Added** cross-document duplicate detector (`duplicateDetector.ts`) catching exact invoice numbers or matching merchant+date+currency+total scans across uploaded queue items.
- **Added** `VerificationSummaryCard` showing discrepancy deltas, check-by-check evidence, original OCR vs corrected total comparisons, tax-mode override, and human review confirmation notes (`45` frontend tests passing).

### Structured Information Extraction
- **Added** currency-aware integer minor-unit parser & formatter (`monetary.ts`) supporting `USD`, `INR`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`, and `BHD` across US/EU separators without IEEE-754 float drift.
- **Added** normalized `ExtractedDocument` schema and bounded `50`-step `UndoRedoState` history stacks (`extractionSchema.ts`).
- **Added** `O(W log W)` spatial sweep-line clustering & multi-format date/field/line-item extractor (`structuredExtractor.ts`) isolating merchant, invoice/receipt number, ISO date, subtotal, discount, multi-component tax breakdown (e.g., CGST/SGST), service charges, total, and line items while preserving `[0..1]` source coordinates.
- **Added** `useExtractedDocument` hook and interactive `ExtractedFieldsPanel` on the Scanner page with live click-to-highlight source bounding boxes in `DocumentPreviewPane`, Undo/Redo controls, and inline money validation (`37` frontend tests passing).

### Browser OCR & Computer Vision
- **Added** pure TypeScript CV preprocessing pipeline (`imageProcessing.ts`): luminance grayscale, bilinear resize, `3x3` median denoising, 2nd–98th percentile contrast stretch, Otsu global thresholding, 2D integral-image (`O(W*H)`) adaptive thresholding, and discrete Laplacian sharpness + brightness/contrast quality scoring.
- **Added** lazy-loaded `PDF.js` page rasterizer (`MAX_PDF_PAGES = 10`) and bounded `Tesseract.js` Web Worker (`ocr.worker.ts`, `ocrWorkerClient.ts`) with transferable `ArrayBuffer` transfers, progress streaming, immediate `worker.terminate()` cancellation, and `60s` idle memory cleanup.
- **Added** original vs preprocessed OCR comparison mode, toggleable preprocessed CV image view, and clickable normalized `[0..1]` word bounding-box overlays in `DocumentPreviewPane.tsx`.
- **Added** Vitest suites covering integral-vs-naive adaptive reference parity, Otsu/median/Laplacian quality checks, Tesseract block flattening, and worker cancellation (`23` frontend tests passing).

### Product Positioning
- **Updated** product copy and documentation to position ProofLens AI explicitly as an open-source, privacy-first **AI Expense Auditor** focused on spotting potential money leaks (overcharges, tax/arithmetic mismatches, missed discounts, duplicate bills, and unmatched transactions).

### Document Ingestion & Image Preparation
- **Added** browser-local magic-byte file signature validation (`PNG`, `JPEG`, `WebP`, `PDF`), file-size (`10 MB`) and batch-size (`20`) caps, and pure `FIFO + Map + Set` upload queue state machine with deterministic `URL.revokeObjectURL` cleanup.
- **Added** Scanner UI dropzone supporting multi-file upload, drag-and-drop, camera capture (with mobile input fallback), offline status detection, synthetic sample receipt generator, 90-degree rotation, and interactive region cropping.
- **Added** Vitest unit and component test suites covering file signature validation, queue deduplication/memory revocation, partial batch errors, drag-and-drop PDFs, rotation, and offline state.

### Application Foundation
- **Added** React 18 + strict TypeScript + Vite + Tailwind CSS frontend shell with accessible navigation, Light/Dark theme persistence, and Vitest test suite.
- **Added** FastAPI modular monolith backend with `/api/v1/health/live`, `/api/v1/health/ready`, canonical `ErrorResponse` handlers, `Content-Length` size guard (`413`), and allowlist-redacted JSON logging.
- **Added** GitHub Actions CI workflow, Dockerfiles & Compose configuration, `.env.example` templates, and MIT `LICENSE`.

### Architecture, Data, Security & UI/UX Design
- **Added** UI/UX design system (`DESIGN_SYSTEM.md`), responsive wireframes (`WIREFRAMES.md`), accessibility/state matrix (`UI_STATES_AND_A11Y.md`), and interactive synthetic HTML prototype.
- **Added** PostgreSQL ER diagram, normalized schema (`BIGINT` minor units + `NUMERIC`), composite/partial indexes, query optimization plan, retention rules, Redis design (`REDIS_DESIGN.md`), and 12-surface STRIDE Threat Model.
- **Added** software architecture suite (`ARCHITECTURE.md`, `MODULE_BOUNDARIES.md`, `API_CONTRACTS.md`, `ERROR_HANDLING.md`, `REPOSITORY_STRUCTURE.md`, `TECH_STACK_COMPARISON.md`) and 10 Architecture Decision Records (`ADR-001`..`ADR-010`).
- **Added** system design suite (`HLD.md`, `LLD.md`, `DATA_FLOW.md`, `CAPACITY_PLANNING.md` for `10`–`100,000` DAU, `SCALABILITY.md`, `FAILURE_HANDLING.md`).
- **Added** product planning suite (`PRD`, competitor analysis, user stories, MVP scope, risk register, free-tier cost analysis, and test strategy).
