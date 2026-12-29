# SECURITY_CHECKLIST.md — Implementation & Pre-Release Security Gates

> **Phase 3 Security Deliverable** — Actionable verification checklist enforced across implementation Phases 5–25.

---

## 1. File Handling & Browser Safety
- [ ] Verify declared MIME type **and** actual magic bytes (`PNG`, `JPEG`, `WebP`, `PDF`) before decoding.
- [ ] Enforce max file size (`10 MB`), max PDF page count (`10` Mode A / `50` Mode B), max image pixels (`16 MP`), and batch cap.
- [ ] Execute PDF rasterization and OCR strictly inside Web Workers with cancellation (`worker.terminate()`).
- [ ] Render all OCR/CSV text exclusively via React text nodes (no `dangerouslySetInnerHTML`).
- [ ] Neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) in CSV and `.xlsx` exporters.

## 2. Backend, Database & Redis Safety (Mode B)
- [ ] Use Pydantic `extra="forbid"` on all request schemas and enforce request body size limits.
- [ ] Use parameterized SQLAlchemy queries exclusively (zero string-interpolated SQL).
- [ ] Scope every workspace query by `user_id` and cover isolation with tests.
- [ ] Keep Redis bound privately with auth/TLS, `<= 500 ms` timeout, and **zero** raw receipts/CSVs stored.
- [ ] Configure structured log redaction so request bodies/headers/secrets never hit logs.

## 3. Privacy, AI & Supply Chain
- [ ] Verify offline/local Mode A triggers **zero** network uploads during document scan & reconciliation (Playwright network-intercept test).
- [ ] Verify "Clear All Local Data" wipes IndexedDB stores cleanly.
- [ ] Isolate untrusted OCR text from LLM system instructions (Phase 20+) and forbid LLM-initiated payments.
- [ ] Run `npm audit`, `pip-audit` (or `uv`), and secret scanning in CI before Phase 25 deployment.
