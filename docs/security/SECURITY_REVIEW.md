# Security Review Summary

## Verified Protections
1. **Local-First Processing (Mode A):** Uploaded documents, images, and CSVs remain inside the user browser tab by default without server transmission.
2. **Magic-Byte Upload Verification:** File extensions are ignored in favor of actual PNG/JPEG/WebP/PDF byte headers plus configurable `10 MB` and `20`-file queue limits.
3. **Spreadsheet Formula Injection Neutralization:** All untrusted text exported to CSV or `.xlsx` is checked for leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters and prefixed with `'`.
4. **Prompt Injection Isolation:** Untrusted OCR substrings are scrubbed of prompt-override phrases before retrieval and never control deterministic minor-unit arithmetic.
5. **Zero Sensitive Logging / Zero Shared Cache Financial Data:** Backend logs use an explicit allowlist JSON formatter, Redis keys cache only public benchmarks, model metadata, ephemeral job IDs, and rate limits, and feedback comments reject payment card sequences.
6. **Dependency Audit:** Frontend `npm audit --omit=dev` verified `0` production vulnerabilities.
7. **HTTP Security Headers:** FastAPI attaches `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and `Content-Security-Policy: default-src 'self'`.

## Residual Scope Limitations
- This is an engineering self-review using automated unit/integration/lint checks on synthetic fixtures—not a formal third-party penetration test or legal/compliance certification.
- Live Docker Compose execution of PostgreSQL and Redis could not run on this workstation because Docker Desktop is not installed; PostgreSQL/Redis behavior was verified against SQLAlchemy+Alembic SQLite and `fakeredis`.
