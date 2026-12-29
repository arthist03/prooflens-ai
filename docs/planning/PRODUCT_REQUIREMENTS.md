# PRODUCT_REQUIREMENTS.md — ProofLens AI PRD

## 1. Problem Statement

People and businesses quietly lose money to subtle expense leaks across receipts, vendor bills, and bank statements—facing three recurring problems:
1. **Unnoticed money leaks and silent arithmetic mistakes** (vendor overcharges, misread tax, missed discounts, duplicate bills, unreconciled charges).
2. **Privacy and cost barriers** in commercial SaaS/API tools that require subscriptions and upload financial records to third-party servers.
3. **Lack of transparency in AI extractors**, which present guesses as facts without bounding-box evidence, calibrated uncertainty, or reproducible evaluation benchmarks.

## 2. Success Metrics (Verifiable, Zero-Fabrication Targets)

| Category | Target Metric | How Measured |
| :--- | :--- | :--- |
| **Product Usability** | First-time user uploads a sample/real receipt and exports verified CSV/JSON in <= 3 primary interactions with zero login | E2E Playwright walkthrough (Phase 10, 26) |
| **Arithmetic Integrity** | 100% pass rate on exact monetary verification test suite (subtotal, tax, discount, multi-currency minor units, insufficient-data guard) | Vitest + Pytest property tests (Phase 9) |
| **ML Calibration & Reliability** | Calibrated ML pipeline reduces incorrectly accepted fields vs raw OCR baseline on untouched synthetic test split | Reproducible benchmark suite (Phases 17–19) |
| **DSA Performance** | Optimized reconciliation matches 10,000 transactions faster than brute-force baseline with verified 1-to-1 match correctness | Python benchmark harness (Phases 11, 24) |
| **Test Coverage & Accessibility** | >= 85% core business logic test coverage; zero P0/P1 bugs; WCAG 2.2 AA automated/keyboard checks across 320px–1920px | Vitest, Pytest, Playwright, axe-core |
| **Hosting Cost** | $0/month operating baseline for Mode A public app | Verified Cloudflare Pages limits (Phase 0, 25) |

---

## 3. Functional Requirements (FR)

- **FR-01 Ingestion & Image Prep:** Upload JPEG/PNG/WebP/PDF, drag-and-drop, camera capture (when supported), multi-file queue, preview, 90-degree rotation, manual crop, magic-byte/size/dimension validation, sample documents.
- **FR-02 Quality & OCR:** Image quality metrics (blur/brightness), grayscale/threshold/denoise preprocessing in Web Workers, Tesseract.js text + word bounding-box extraction, progress indicator, cancellation.
- **FR-03 Structured Extraction:** Extract merchant, invoice number, date, currency, line items, subtotal, discount, tax, and total; normalize formats; preserve bounding-box source coordinates; highlight document region on field selection; manual edit + undo/redo.
- **FR-04 Verification Engine:** Exact monetary validation for tax-exclusive, tax-inclusive, coupons, service charges, refunds, and rounding; explain discrepancies with evidence; emit `insufficient_data` instead of false error when breakdown is missing; duplicate document detection.
- **FR-05 Reconciliation (Phase 11):** Import bank/card CSV, map columns, normalize dates/amounts/merchants, detect exact/fuzzy/ambiguous/refund/unmatched entries, enforce 1-to-1 confirmation rules, explain proposed matches.
- **FR-06 Export & Privacy Controls:** Formula-safe CSV, Excel (`.xlsx`), and JSON exports; opt-in local IndexedDB history; one-click "Clear All Local Data".
- **FR-07 Public Benchmarks & Feedback:** Public `/benchmarks` dashboard displaying reproducible versioned metrics, latency, failure cases, and dataset limitations; `/feedback` form with rating, category, optional comment, and zero mandatory email or document capture.
- **FR-08 Optional Mode B & C Extensions:** FastAPI endpoints, PostgreSQL/Redis persistence/caching, calibrated ML confidence, ONNX browser inference, optional RAG/VLM Q&A, LangGraph HITL workflow.

---

## 4. Non-Functional Requirements (NFR)

| Attribute | Requirement |
| :--- | :--- |
| **Privacy** | Zero document upload by default in Mode A; explicit consent required for any server transmission or local storage persistence. |
| **Security** | Input validation (file signatures + Zod/Pydantic), CSP & security headers, formula-injection neutralization on exports, redacted logging, untrusted-text isolation for LLM prompts. |
| **Reliability & Offline** | Mode A remains fully operational offline (once assets loaded) and when Mode B/Redis/PostgreSQL/AI APIs are down. Graceful cancellation and explicit error recovery. |
| **Performance** | OCR and image preprocessing execute off the main UI thread (Web Workers) to prevent UI freezing; P95 browser responsiveness kept smooth across batches. |
| **Accessibility** | Target WCAG 2.2 AA: keyboard navigation, visible focus rings, ARIA labels, `prefers-reduced-motion` support, color never the sole status indicator, responsive from `320px` to `1920px`. |
| **Maintainability** | Strict TypeScript + typed Python, modular domain separation, ADRs for major decisions, >= 85% core logic test coverage. |
| **Cost** | $0/month baseline infrastructure for public Mode A. |

---

## 5. Explicit Exclusions & Assumptions

### Exclusions (What ProofLens AI Will NOT Do)
- Will **not** certify documents as legally valid, tax-compliant, authentic, or non-fraudulent.
- Will **not** connect directly to live bank accounts (Plaid/open-banking credentials) or initiate payments.
- Will **not** mandate user login or paywall core scanning/exporting.
- Will **not** auto-collect user receipts or CSVs for model training.

### Key Assumptions
1. Users have modern evergreen browsers supporting Web Workers, Canvas, WebAssembly, and IndexedDB.
2. Users accept that browser-based OCR accuracy depends on image resolution/lighting and that human review remains necessary for low-confidence fields.
3. Public synthetic/licensed datasets are sufficient for reproducible ML benchmarking without touching private user files.
