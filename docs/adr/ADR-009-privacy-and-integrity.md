# ADR-009: Privacy, Untrusted Data Isolation & Monetary Precision

- **Status:** Accepted (2026-12-29)
- **Context:** Document extraction handles untrusted images/PDFs/CSVs and financial amounts where rounding bugs, XSS, CSV formula injection, or prompt injection could harm users.
- **Decision:** Enforce four cross-cutting invariants: (1) local-only default processing, (2) currency-aware integer minor units (TS) & `Decimal` (Python) everywhere, (3) magic-byte file validation + CSV/Excel formula prefix neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), and (4) explicit non-certification disclaimers + `insufficient_data` states.
- **Alternatives Considered:** Standard JS `number` / Python `float` math (fails exact penny checks), trusting file extensions alone, unescaped CSV writes.
- **Consequences:** Eliminates binary float drift and spreadsheet injection vulnerabilities by architecture; adds explicit schema mapping overhead for currencies with different minor-unit scales (`USD=2`, `JPY=0`, `BHD=3`).
