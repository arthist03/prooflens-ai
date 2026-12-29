# MVP_SCOPE.md — Core MVP vs Advanced Scope

## 1. Core MVP Definition (Target Milestone: Phases 5–11)

The **First Public Static MVP (Phase 10)** + **Reconciliation Extension (Phase 11)** delivers a complete, genuinely useful product running 100% locally in the browser (Mode A) at **$0/month hosting cost**:

### Included in Core MVP
1. **Home & Sample Playground:** Immediate upload dropzone + "Try sample documents" + plain-language local-processing privacy note.
2. **Scanner & Preprocessing (Phases 6–7):** Multi-file image/PDF upload, camera capture (where supported), preview, rotate/crop, blur/brightness quality score, grayscale/threshold/denoise in Web Worker, progress + cancel button.
3. **Extraction & Source Traceability (Phase 8):** Normalized schema (`merchant`, `invoice_number`, `date`, `currency`, `line_items`, `subtotal`, `discount`, `tax`, `total`), word bounding-box highlighting, manual edit with undo/redo, uncertainty indicators.
4. **Deterministic Verification (Phase 9):** Exact minor-unit/`Decimal` math checks, tax-inclusive/exclusive handling, discounts/refunds/service charges, duplicate detection, explicit insufficient-data handling, human confirmation flags.
5. **Safe Export & Local Privacy (Phase 10):** Formula-safe CSV, Excel (`.xlsx`), and JSON export; opt-in IndexedDB history; one-click "Clear all local data"; offline-capable core flow.
6. **Transaction Reconciliation (Phase 11):** Bank CSV import, column mapping, deterministic + similarity matching, 1-to-1 assignment constraint, ambiguous & unmatched flags, match explanations, interactive synthetic DSA comparison view.
7. **Core UX & Accessibility:** Light/dark theme, mobile-first layout verified at `320px`–`1920px`, keyboard navigation, WCAG 2.2 AA contrast & focus rings, all 11 mandatory UI states.

---

## 2. Deferred Until Post-MVP (Phases 12–25)

Do **not** build these until the Core MVP is implemented, tested, and reviewed:
- **Mode B Backend Stack (Phases 12–15):** FastAPI service, PostgreSQL migrations, Redis cache-aside/rate limiting/job tracking, anonymous feedback collection.
- **Mode C ML/DL & Benchmarking (Phases 16–19):** Synthetic invoice generator, calibrated field reliability classifier, lightweight PyTorch/ONNX CNN, public `/benchmarks` runner & dashboard.
- **GenAI & Agentic Layer (Phases 20–21):** Evidence-grounded RAG document Q&A, optional VLM/user-supplied LLM extraction, LangGraph HITL workflow.
- **MLOps & Production Ops (Phases 22–25):** Drift monitoring, model registry metadata, Docker Compose packaging, GitHub Actions CI/CD.

---

## 3. UI/UX Baseline Rules Summary

- **Palette:** Light (`#F8FAFC` bg, `#FFFFFF` surface, `#0F172A` text, `#2563EB` primary); Dark (`#0B1120` bg, `#111827` surface, `#F8FAFC` text, `#60A5FA` primary).
- **Navigation:** `Scan` | `Reconcile` | `Benchmarks` | `Documentation` | `GitHub` | `Theme switch`.
- **Anti-Bloat Guardrails:** Flat surfaces, tabular numerals (`tabular-nums`) for all financial numbers, no decorative fake charts, no forced registration, no fake delays.
