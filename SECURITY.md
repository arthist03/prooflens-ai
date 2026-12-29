# Security Policy — ProofLens AI

## Security & Privacy Philosophy

ProofLens AI handles financial documents (receipts, invoices, transaction CSVs) that may contain personally identifiable or sensitive financial data. Security and privacy are foundational design constraints, not afterthoughts:

1. **Local-First Default (Mode A):** Document images, PDFs, OCR text, extracted fields, and transaction CSVs are processed inside the user's browser and never leave the device unless the user explicitly enables optional backend/AI features in Mode B.
2. **No Default Cloud Persistence:** We do not retain uploaded documents or financial line items on servers by default.
3. **Zero Sensitive Caching or Logging:** Shared Redis caches and server logs must never store raw document text, merchant/amount/date payloads, or credentials.
4. **Untrusted Content Isolation:** OCR text and CSV cells are untrusted inputs. UI rendering must avoid raw HTML injection, spreadsheet exports must neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`), and optional LLM prompts must strictly isolate instructions from document text.
5. **No Automated Legal/Fraud Claims:** ProofLens AI provides review signals and arithmetic checks—never legal, tax, or fraud certification.

## Supported Versions

| Version / Stage | Security Support |
| :--- | :--- |
| Phase 0 (Planning Only) | Threat modeling & security requirements defined; no runtime code shipped yet. |

## Reporting a Vulnerability

If you discover a security or privacy vulnerability once code is published:
- **Do not** open a public GitHub issue with exploit details or sensitive payloads.
- Report privately via GitHub Security Advisories (once the public repository is created) or contact the maintainer listed in `README.md`.
- Please include steps to reproduce using **synthetic/fictional** documents only—never send real personal receipts or bank statements.
