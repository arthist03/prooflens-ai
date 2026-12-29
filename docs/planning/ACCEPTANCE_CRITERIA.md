# ACCEPTANCE_CRITERIA.md — Verification Gates

## 1. Phase 0 Acceptance Criteria (Current Phase)

| ID | Criterion | Verification Method | Required Status |
| :--- | :--- | :--- | :--- |
| AC-00-1 | Existing workspace, files, installed tools, and Git state audited without fabricating or modifying unrelated files | Command output inspection (`Get-ChildItem`, `git rev-parse`, version checks) | PASS |
| AC-00-2 | No application code, package installation, paid service initialization, or deployment executed in Phase 0 | Directory inspection | PASS |
| AC-00-3 | Competitor analysis & free-tier hosting limits researched with verified 2026-12-29 documentation dates and fallbacks | Search citations recorded in `COMPETITOR_ANALYSIS.md` and `COST_ANALYSIS.md` | PASS |
| AC-00-4 | All Phase 0 planning files, governance files, living indexes, Phase 0 report, and Phase 0 learning guide created and internally consistent | File presence + cross-link consistency check | PASS |
| AC-00-5 | Unresolved decisions and environment risks (`ENV-001` parent `.git`, `ENV-002` missing Docker, license choice) explicitly documented | Review of `PROJECT_STATE.md`, `BUG_TRACKER.md`, `RISK_REGISTER.md` | PASS |

---

## 2. Core MVP (Mode A — Phases 6–11) Acceptance Gates (Preview)

Before Mode A can be declared ready for public release:
- **End-to-End Flow:** Upload/sample -> preprocess -> OCR in Web Worker -> extract -> verify -> edit -> export CSV/XLSX/JSON -> clear local data works cleanly in a real browser with network offline after load.
- **Accuracy & Math:** Arithmetic verification catches known seeded discrepancies while passing valid tax-inclusive, tax-exclusive, discount, refund, and zero-decimal currency (`JPY`) fixtures.
- **Security:** Spreadsheet injection test strings (`=1+1`, `@SUM`, `+cmd`, `-2+3`) are neutralized in exported files; zero document bytes leave the browser in local-only mode.
- **Accessibility & Responsive:** Zero horizontal overflow at `320px`, `375px`, `430px`, `768px`, `1024px`, `1440px`, `1920px`; full keyboard traversal; WCAG 2.2 AA contrast.
- **Coverage & Stability:** >= 85% core logic unit/integration coverage; 0 open P0/P1 bugs.
