# FEATURE_MATRIX.md — Product Requirements & Status Tracker

Status legend: `Planned` | `In Progress` | `Implemented` | `Tested` | `Manually verified` | `Partially implemented` | `Blocked` | `Not applicable`

---

## Core Features (40 Required Product Features)

| ID | Feature | Milestone | Status | Files | Automated Tests | Manual / Browser Verified |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CORE-01 | Upload receipt and invoice images | Core Browser MVP | **Tested** | `frontend/src/features/upload/UploadDropzone.tsx`, `frontend/src/domain/fileValidation.ts` | Yes (Vitest) | Pending |
| CORE-02 | Drag-and-drop file support | Core Browser MVP | **Tested** | `frontend/src/features/upload/UploadDropzone.tsx` | Yes (Vitest) | Pending |
| CORE-03 | Camera capture support where available | Core Browser MVP | **Implemented** | `frontend/src/features/upload/UploadDropzone.tsx` | Partial | Pending |
| CORE-04 | PDF document support | Core Browser MVP | **Implemented** (`pdfjs-dist` lazy rasterizer up to 10 pages + Web Worker OCR) | `frontend/src/services/pdfRasterizer.ts`, `useOcrPipeline.ts` | Partial | Pending |
| CORE-05 | Multiple document processing | Core Browser MVP | **Partially implemented** (bounded multi-file queue + multi-page PDF OCR; batch OCR queue next) | `frontend/src/domain/uploadQueue.ts`, `useOcrPipeline.ts` | Yes (Vitest) | Pending |
| CORE-06 | Image preview | Core Browser MVP | **Tested** | `frontend/src/features/upload/DocumentPreviewPane.tsx` | Yes (Vitest) | Pending |
| CORE-07 | Image rotation and cropping | Core Browser MVP | **Tested** (rotation UI tested; crop clamped & canvas-rendered) | `frontend/src/features/upload/DocumentPreviewPane.tsx`, `fileIngestion.ts` | Yes (Vitest) | Pending |
| CORE-08 | Image quality assessment | Core Browser MVP | **Tested** (brightness, contrast, Laplacian sharpness + warnings) | `frontend/src/domain/imageProcessing.ts`, `DocumentPreviewPane.tsx` | Yes (Vitest) | Pending |
| CORE-09 | OCR text extraction | Core Browser MVP | **Tested** (Web Worker `Tesseract.js`, progress, cancel, word bboxes, original vs CV compare) | `frontend/src/workers/ocr.worker.ts`, `ocrWorkerClient.ts`, `ocrTypes.ts` | Yes (Vitest) | Pending |
| CORE-10 | Structured field extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts`, `extractionSchema.ts` | Yes (Vitest) | Pending |
| CORE-11 | Merchant name extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-12 | Invoice number extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-13 | Date extraction | Core Browser MVP | **Tested** (ISO, named month, `DD/MM`/`MM/DD` ambiguity note) | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-14 | Currency extraction | Core Browser MVP | **Tested** (`USD`, `INR`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`, `BHD`) | `frontend/src/domain/monetary.ts` | Yes (Vitest) | Pending |
| CORE-15 | Subtotal extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-16 | Tax extraction | Core Browser MVP | **Tested** (single tax & multi-component CGST/SGST/VAT breakdown) | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-17 | Discount extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-18 | Total extraction | Core Browser MVP | **Tested** | `frontend/src/domain/structuredExtractor.ts` | Yes (Vitest) | Pending |
| CORE-19 | Line-item extraction | Core Browser MVP | **Tested** (quantity, unit price, total, manual add/edit/remove) | `frontend/src/domain/structuredExtractor.ts`, `ExtractedFieldsPanel.tsx` | Yes (Vitest) | Pending |
| CORE-20 | Original document source highlighting | Core Browser MVP | **Tested** (click/focus field highlights normalized bbox on preview) | `frontend/src/features/extraction/ExtractedFieldsPanel.tsx`, `DocumentPreviewPane.tsx` | Yes (Vitest) | Pending |
| CORE-21 | Manual field editing | Core Browser MVP | **Tested** (inline validation + bounded 50-step Undo/Redo) | `frontend/src/hooks/useExtractedDocument.ts`, `ExtractedFieldsPanel.tsx` | Yes (Vitest) | Pending |
| CORE-22 | Arithmetic verification | Core Browser MVP | **Tested** (exact minor-unit DAG checks, tax-inclusive/exclusive auto-detect, discounts, refunds, missing-data guard) | `frontend/src/domain/verificationEngine.ts`, `VerificationSummaryCard.tsx` | Yes (Vitest) | Pending |
| CORE-23 | Duplicate document detection | Core Browser MVP / Recon | **Tested** (SHA-256 queue dedup + cross-document invoice# & merchant/date/total checks) | `frontend/src/domain/uploadQueue.ts`, `frontend/src/domain/duplicateDetector.ts` | Yes (Vitest) | Pending |
| CORE-24 | Transaction CSV import | Reconciliation | **Tested** (RFC-4180 CSV parser + Debit/Credit split & custom column mapping) | `frontend/src/domain/csvStatementParser.ts`, `ReconcilePage.tsx` | Yes (Vitest) | Pending |
| CORE-25 | Transaction reconciliation | Reconciliation | **Tested** (Amount-bucket hash + binary-search date window + Min-Heap Top-K + Hungarian 1-to-1 matching) | `frontend/src/domain/reconciliationEngine.ts`, `ReconcilePage.tsx` | Yes (Vitest) | Pending |
| CORE-26 | Unmatched transaction identification | Reconciliation | **Tested** (Unmatched bank charges, unmatched receipts, ambiguous ties & split-payment hints) | `frontend/src/domain/reconciliationEngine.ts`, `ReconcilePage.tsx` | Yes (Vitest) | Pending |
| CORE-27 | Confidence and uncertainty indicators | Core MVP / ML | **Tested** (OCR % badges, missing-field states, `insufficient_data` audit guard, date ambiguity notes) | `frontend/src/features/extraction/ExtractedFieldsPanel.tsx`, `verificationEngine.ts` | Yes (Vitest) | Pending |
| CORE-28 | Human review workflow | Core MVP / Recon | **Tested** (editable fields, Undo/Redo, confirm-despite-warning with audit note, original vs edited snapshot) | `frontend/src/features/verification/VerificationSummaryCard.tsx`, `useExtractedDocument.ts` | Yes (Vitest) | Pending |
| CORE-29 | CSV export (formula-safe) | Core Browser MVP | **Tested** (RFC-4180 + OWASP `=,+,-,@,\t,\r` neutralization) | `frontend/src/domain/exportFormatter.ts`, `ExportActionsBar.tsx` | Yes (Vitest) | Pending |
| CORE-30 | Excel export (formula-safe) | Core Browser MVP | **Tested** (dependency-free PKZIP OOXML `.xlsx` + XML-escaped neutralized strings + exact numeric `<v>`) | `frontend/src/services/excelExporter.ts`, `ExportActionsBar.tsx` | Yes (Vitest + Python zip check) | Pending |
| CORE-31 | JSON export | Core Browser MVP | **Tested** (`schema_version: 1.0`, original OCR snapshot & disclaimer) | `frontend/src/domain/exportFormatter.ts`, `ExportActionsBar.tsx` | Yes (Vitest) | Pending |
| CORE-32 | Local document history with explicit consent | Core Browser MVP | **Tested** (default-OFF opt-in consent + IndexedDB store) | `frontend/src/services/localHistoryStore.ts`, `LocalHistoryPanel.tsx` | Yes (Vitest) | Pending |
| CORE-33 | Clear all local data | Core Browser MVP | **Tested** (wipes IndexedDB history, consent flag, active queue, and OCR state) | `frontend/src/services/localHistoryStore.ts`, `ScanPage.tsx` | Yes (Vitest) | Pending |
| CORE-34 | Sample document playground | Core Browser MVP | **Tested** (in-browser sample ingestion + downloadable synthetic sample PNG) | `frontend/src/services/fileIngestion.ts`, `UploadDropzone.tsx`, `ScanPage.tsx` | Yes (Vitest) | Pending |
| CORE-35 | Anonymous user feedback | Full-Stack Mode B | **Tested** (React form + FastAPI `/api/v1/feedback` + SQLite/Postgres + Redis rate limit + offline draft fallback) | `frontend/src/pages/FeedbackPage.tsx`, `backend/app/api/v1/feedback.py` | Yes (Vitest + Pytest) | Pending |
| CORE-36 | Public benchmark dashboard | ML & Evaluation | **Tested** (reproducible `/benchmarks` dashboard loading held-out experiments A–F & ONNX metrics) | `frontend/src/pages/BenchmarksPage.tsx`, `benchmarks/experiments/run_benchmarks.py` | Yes (Vitest + Pytest) | Pending |
| CORE-37 | Mobile responsive interface (320px–1920px) | UI Design / Core MVP | **Implemented** (responsive Tailwind grids, flex-wrap action bars, mobile drawer nav) | `frontend/src/components/layout/AppShell.tsx`, `ScanPage.tsx`, `ReconcilePage.tsx` | Partial | Pending |
| CORE-38 | Keyboard accessibility (WCAG 2.2 AA) | UI Design / Core MVP | **Implemented** (skip links, ARIA roles/dialogs, focus rings, Esc-dismissible Guided Tour) | `AppShell.tsx`, `GuidedTourOverlay.tsx`, `UploadDropzone.tsx` | Yes (Vitest RTL roles) | Pending |
| CORE-39 | Dark and light theme | Foundation | **Tested** | `frontend/src/hooks/useTheme.tsx`, `frontend/src/hooks/themeContext.ts`, `frontend/src/index.css` | Yes (Vitest) | No |
| CORE-40 | Offline-capable core workflow | Core Browser MVP | **Tested** (static bundle + client-side validation/extraction/verification/export + offline indicator) | `frontend/vite.config.ts`, `ScanPage.tsx` | Yes (Vitest + `vite preview`) | Pending |

---

## Advanced Features (20 Post-MVP Features)

| ID | Feature | Milestone | Status |
| :--- | :--- | :--- | :--- |
| ADV-01 | ML-based document classification | ML & Evaluation | Planned |
| ADV-02 | ML-based confidence calibration | ML & Evaluation | **Tested** (Scikit-learn Platt `CalibratedClassifierCV` + Brier & ECE) |
| ADV-03 | Learned transaction matching | ML & Evaluation | **Implemented baseline** (`ALG-07` indexed + Hungarian matcher) |
| ADV-04 | Multilingual OCR | ML & Evaluation | Planned |
| ADV-05 | Multi-currency document support | Core MVP / Recon | **Tested** (`USD`, `INR`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`, `BHD`) |
| ADV-06 | AI-assisted document question answering | GenAI & RAG | **Tested** (`documentQa.ts` deterministic math + `qa_engine.py` Top-K retrieval) |
| ADV-07 | Semantic document retrieval | GenAI & RAG | **Tested** (normalized TF cosine + Min-Heap `ALG-09`) |
| ADV-08 | Optional vision-language model integration | GenAI & RAG | Planned (architecture isolated) |
| ADV-09 | Optional LLM integration | GenAI & RAG | **Implemented cleanly** (configurable API mode boundary + prompt sanitization) |
| ADV-10 | Agentic document processing (LangGraph) | Agentic Workflows | **Tested** (`ml/agents/audit_workflow.py` typed StateGraph HITL routing) |
| ADV-11 | Model comparison playground | ML & Evaluation | **Tested** (`BenchmarksPage.tsx` Exp A–F + live `/reconcile` DSA bench) |
| ADV-12 | Automated evaluation pipelines | MLOps | **Tested** (`benchmarks/experiments/run_benchmarks.py` + GitHub Actions CI) |
| ADV-13 | Model performance drift monitoring | MLOps | **Tested** (`ml/registry/drift_monitor.py` PSI & KS tests) |
| ADV-14 | Data quality monitoring | MLOps | **Tested** (`ml/datasets/receipt_corpus.py` EDA + leakage checks) |
| ADV-15 | Developer API (FastAPI) | Full-Stack Mode B | **Tested** (`/api/v1/health/*`, `/audit/verify`, `/feedback`, `/benchmarks`, `/models`) |
| ADV-16 | Docker-based self-hosting | Full-Stack / Release | **Implemented** (`infrastructure/docker/*`, requires Docker host to run) |
| ADV-17 | Progressive Web App support | Release | Planned |
| ADV-18 | Duplicate detection across visually different images | ML & Optimization | Planned |
| ADV-19 | Active learning using explicitly contributed data | MLOps | Planned |
| ADV-20 | Batch-processing optimization | Optimization | Planned |
