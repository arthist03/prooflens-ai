# TEST_STRATEGY.md — ProofLens AI

## 1. Philosophy & Quality Gates

ProofLens AI follows **verification-driven development**:
- No feature is marked `Implemented` + `Tested` until automated tests pass against real execution.
- Target **>= 85% meaningful line/branch coverage** on core business logic (extraction parsers, monetary verification arithmetic, reconciliation matching, export sanitization, API validators, and ML evaluation metrics).
- Never pad coverage with trivial assertion-free tests; prioritize failure paths, edge cases, and invariants.
- Any **P0** or **P1** bug blocks phase completion until fixed and protected by a regression test.

---

## 2. Test Pyramid & Tooling

| Layer | Scope | Tools (Frontend / Backend / ML) | Execution Frequency |
| :--- | :--- | :--- | :--- |
| **Static Analysis & Types** | Strict TypeScript, Python types, lint, formatting | `tsc --noEmit`, ESLint, `ruff`, `mypy`/`pyright` | Every commit & CI PR |
| **Unit & Property Tests** | Monetary math, date/currency parsers, matching algorithms, CSV export formula escaping, schemas | `vitest`, `pytest`, `hypothesis` (property-based math invariants) | Every commit & phase |
| **Integration Tests** | Web Worker OCR pipeline, IndexedDB storage/wipe, FastAPI + PostgreSQL + Redis cache-aside/fallback | `vitest` + fake-indexeddb, `pytest` + `httpx` + Testcontainers/local DB | Every backend/worker phase |
| **Contract Tests** | Shared JSON schemas between TypeScript frontend and Pydantic backend | JSON Schema validation + OpenAPI schema tests | Phase 12+ |
| **UI, E2E & Accessibility** | Full browser upload -> scan -> edit -> verify -> export -> clear flows; 320px–1920px viewports; WCAG 2.2 AA; offline mode | React Testing Library, Playwright, `@axe-core/playwright` | Phases 6–11, 25–26 |
| **ML & Benchmark Evaluation** | Deterministic vs ML vs calibrated models on held-out synthetic splits; drift & regression checks | `pytest` + custom reproducible Python eval harness | Phases 16–22 |
| **Performance & Security** | Algorithm complexity scaling (10 to 100k records), Redis cold/warm/down latency, dependency audits, log redaction checks | `pytest-benchmark` / `time.perf_counter`, `npm audit`, `pip-audit` | Phases 11, 14, 23–24 |

---

## 3. Mandatory Test Scenarios Matrix

Every applicable scenario below will be implemented as automated regression cases across Phases 6–26:

1. **Document Inputs:** Valid receipt, multi-receipt batch, PDF multi-page/single-page, rotated/skewed image, low-contrast/blurry image, empty file, corrupted/truncated file, disguised file extension (magic-byte mismatch), file exceeding size/pixel limits, unsupported MIME type.
2. **Extraction & Arithmetic:** Missing subtotal/tax/total, tax-inclusive vs tax-exclusive invoices, coupons/discounts, service charges, refunds (negative totals), multi-currency symbols/codes (`USD`, `INR`, `EUR`, `JPY` zero-decimal), genuine arithmetic discrepancy vs insufficient-info warning.
3. **Reconciliation:** Empty CSV, malformed CSV headers, same amount on different dates, same date with different amounts, duplicate receipts, similar but distinct merchants (`Starbucks #102` vs `Starbucks #419`), refund matching, partial/split payment ambiguity, 1-to-1 assignment constraint.
4. **Resilience & Privacy:** Offline mode (Mode A), backend unavailable, Redis unavailable, PostgreSQL unavailable, AI provider timeout/malformed JSON, user mid-OCR cancellation, one-click Clear All Local Data, zero raw document text in server logs or network requests in local-only mode.
5. **Security:** Formula injection payloads (`=CMD(...)`, `+1+1`, `@SUM(...)`, `-2+3`, `\t=`) neutralized in CSV and Excel exports; XSS strings in merchant/item names rendered safely as plain text.
