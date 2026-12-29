# USER_STORIES.md — Target Personas, Pain Points & User Stories

## 1. Primary Personas

| Persona | Profile | Core Pain Points | Primary Need |
| :--- | :--- | :--- | :--- |
| **P1: Freelancer / Consultant** | Tracks 20–80 monthly expenses across client projects and travel | Paid SaaS eats margins; bank CSV exports show cryptic merchant codes without itemized tax details | Fast upload, tax/total check, CSV matching, clean Excel/CSV export |
| **P2: Small Business Owner / Bookkeeper** | Reviews supplier invoices and employee reimbursements | Vendor arithmetic mistakes, duplicate bill submissions, reluctance to upload sensitive PDFs to random cloud tools | Local privacy, duplicate alerts, line-item math verification, clear review status |
| **P3: Student / Household User** | Splits bills and tracks budgets on a mobile phone or laptop | Forced sign-ups, confusing dashboards, slow multi-step wizards | Instant sample playground, mobile-friendly scan, zero account required |
| **P4: AI/ML Engineer / Recruiter / Researcher** | Evaluates engineering rigor and model reliability | Black-box AI demos with cherry-picked examples and zero error analysis | Public benchmark dashboard, ablation results, failure cases, clean architecture & ADRs |

---

## 2. Core User Stories

### Ingestion & Scanning (Phases 6–8)
- **US-01:** As a *freelancer*, I want to drag and drop multiple receipt images or PDFs without creating an account so I can start extracting numbers immediately.
- **US-02:** As a *mobile user*, I want to rotate and crop a tilted receipt photo before OCR so noisy backgrounds do not ruin text recognition.
- **US-03:** As a *new visitor*, I want to click "Try sample documents" so I can evaluate ProofLens AI safely before uploading my own files.
- **US-04:** As a *reviewer*, I want clicking an extracted field (e.g., `Tax: $4.20`) to highlight its bounding box on the document preview so I can visually confirm where the number came from.
- **US-05:** As a *reviewer*, I want to edit any misread value with undo/redo support so I stay in full control of final numbers.

### Verification & Export (Phases 9–10)
- **US-06:** As a *bookkeeper*, I want ProofLens AI to verify `subtotal - discount + tax + charges == total` using exact decimal arithmetic and explain any discrepancy so I catch billing errors fast.
- **US-07:** As a *user scanning an incomplete receipt*, I want the system to tell me "Insufficient breakdown to verify tax" rather than falsely claiming an arithmetic error.
- **US-08:** As a *privacy-conscious user*, I want one-click "Clear all local data" and formula-safe CSV/Excel/JSON export so no sensitive history lingers and exported spreadsheets never execute formulas.

### Reconciliation (Phase 11)
- **US-09:** As a *freelancer*, I want to import my bank CSV, map its columns, and see matched, unmatched, and ambiguous transactions with plain-English match explanations so month-end reconciliation takes minutes.

### Benchmarks & Feedback (Phases 15, 19)
- **US-10:** As a *researcher*, I want to inspect OCR/ML accuracy, expected calibration error (ECE), latency, and real failure cases on the Benchmarks page so I can judge model trustworthiness objectively.
- **US-11:** As a *user*, I want to submit an anonymous rating and error category without entering an email or uploading my receipt so I can help improve the tool safely.
