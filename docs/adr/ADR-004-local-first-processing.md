# ADR-004: Local-First Processing & Opt-In Browser Storage

- **Status:** Accepted (2026-12-29)
- **Context:** Financial receipts and bank CSVs contain sensitive personal and business details. Users hesitate to sign up or upload files to unknown tools.
- **Decision:** Process all Mode A documents, math checks, reconciliation, and exports **100% locally in browser memory by default**; require explicit user opt-in before persisting history to **IndexedDB**, and provide one-click "Clear All Local Data".
- **Alternatives Considered:** Mandatory cloud accounts + S3 upload (violates zero-login and privacy goals, adds cloud storage costs), `localStorage` persistence (synchronous, `~5 MB` limit).
- **Consequences:** Zero server data-breach liability for Mode A scans and instant onboarding; multi-device cloud sync is intentionally excluded from Core MVP.
