# DECISION_INDEX.md — Architecture Decision Records (ADRs) Index

Architecture Decision Records formally begin in **Phase 2 — Software Architecture**, where each major choice is evaluated against alternatives, trade-offs, and failure modes. Below are the Phase 0 preliminary planning decisions and the ADR queue for Phase 2.

---

## Preliminary Planning Decisions (Phase 0)

| ID | Date | Decision | Status | Summary |
| :--- | :--- | :--- | :--- | :--- |
| DEC-000-1 | 2026-12-29 | Three-Mode Separation (A: Browser, B: Full-Stack, C: Research) | Accepted (Phase 0) | Keeps public app $0/month, private, and immune to free backend sleep limits while enabling full-stack & ML engineering depth. |
| DEC-000-2 | 2026-12-29 | Cloudflare Pages as Primary Free Static Host | Accepted (Phase 0) | Unlimited static bandwidth/requests, commercial use allowed, no credit card required (verified 2026-12-29). |
| DEC-000-3 | 2026-12-29 | Exact Monetary Arithmetic (`Decimal` / Minor Units) | Accepted (Phase 0) | Prevents IEEE-754 rounding errors (`0.1 + 0.2 !== 0.3`) across currencies. |
| DEC-000-4 | 2026-12-29 | Open Unresolved Choices for User Confirmation | Pending User Input | License (`MIT` recommended), dedicated `git init`, `npm` vs `pnpm`, Docker Desktop install timeline. |

---

## Architecture Decision Records (Phase 2 — Accepted)

| ADR ID | Topic | Status | File |
| :--- | :--- | :--- | :--- |
| ADR-001 | Frontend Framework & Build Tooling (React + TypeScript + Vite) | Accepted (2026-12-29) | [ADR-001](../adr/ADR-001-frontend-technology.md) |
| ADR-002 | Backend Framework (FastAPI Modular Monolith vs Microservices) | Accepted (2026-12-29) | [ADR-002](../adr/ADR-002-backend-technology.md) |
| ADR-003 | Browser OCR & PDF Engine (Tesseract.js + PDF.js in Web Workers) | Accepted (2026-12-29) | [ADR-003](../adr/ADR-003-ocr-technology.md) |
| ADR-004 | Local-First Processing & Opt-In IndexedDB Storage | Accepted (2026-12-29) | [ADR-004](../adr/ADR-004-local-first-processing.md) |
| ADR-005 | Relational Database Strategy (PostgreSQL / Neon / Cloudflare D1) | Accepted (2026-12-29) | [ADR-005](../adr/ADR-005-database-technology.md) |
| ADR-006 | Redis Strategy (Cache-Aside, Rate Limits & Graceful Degradation) | Accepted (2026-12-29) | [ADR-006](../adr/ADR-006-redis-strategy.md) |
| ADR-007 | ML Deployment Strategy (Scikit-learn/PyTorch -> ONNX Runtime Web) | Accepted (2026-12-29) | [ADR-007](../adr/ADR-007-ml-deployment.md) |
| ADR-008 | Free Hosting & Deployment Topology ($0/month Budget) | Accepted (2026-12-29) | [ADR-008](../adr/ADR-008-hosting-strategy.md) |
| ADR-009 | Privacy, Untrusted Data Isolation & Monetary Precision | Accepted (2026-12-29) | [ADR-009](../adr/ADR-009-privacy-and-integrity.md) |
| ADR-010 | Verification-Driven Testing Strategy | Accepted (2026-12-29) | [ADR-010](../adr/ADR-010-testing-strategy.md) |
