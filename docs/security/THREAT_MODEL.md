# THREAT_MODEL.md — Defensive STRIDE Threat Model

> **Phase 3 Security Design Deliverable** — Defensive threat analysis covering all 12 required ProofLens AI surfaces. *Note: This is an engineering threat model, not a formal third-party penetration test or compliance certification.*

---

## 1. Threat Coverage Matrix (12 Mandatory Surfaces)

| # | Asset / Surface | STRIDE Threat(s) | Concrete Attack / Failure Scenario | Mitigation Control |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Sensitive Financial Info** | Information Disclosure | Receipt amounts, merchant names, or bank CSVs leak off device | Mode A runs 100% browser-local by default; zero automatic cloud uploads; opt-in IndexedDB only |
| 2 | **Uploaded Files** | Tampering, DoS | Attacker uploads disguised `.exe` renamed `.png`, `500 MB` zip bomb, or `50,000 x 50,000` pixel decompression bomb | Magic-byte inspection, MIME allowlist (`PNG`, `JPEG`, `WebP`, `PDF`), file size cap (`10 MB`), page cap (`10`), canvas pixel cap (`16 MP`), Web Worker isolation |
| 3 | **Browser Storage (IndexedDB)** | Information Disclosure (Shared Device) | User scans receipts on a shared laptop and leaves data in browser storage | Opt-in consent toggle (`OFF` by default), explicit shared-device warning, one-click **"Clear All Local Data"** button |
| 4 | **Authentication (Optional Mode B)** | Spoofing, Elevation of Privilege | Brute-force login, weak password hashing, predictable session tokens | Optional in Mode B only (Mode A needs zero login); Argon2/bcrypt password hash, `HttpOnly`/`Secure`/`SameSite=Lax` cookies or short-lived signed tokens, rate-limited auth routes |
| 5 | **Database Records** | Tampering, SQLi, Cross-Tenant Leak | SQL injection or user A reading user B's consented `document_metadata` / `transactions` | Parameterized SQLAlchemy queries only, `WHERE user_id = current_user.id` ownership checks in every repo query, `uq_recon_confirmed_*` integrity constraints |
| 6 | **API Requests** | Tampering, DoS, CSRF | Oversized JSON payloads, mass assignment, flood requests, cross-site state changes | Pydantic `extra="forbid"`, `Content-Length` body limits, Redis rate limiting, strict CORS allowlist, CSRF tokens / `SameSite` on cookie routes |
| 7 | **Third-Party AI Providers (Phase 20+)** | Information Disclosure, Prompt Injection | Receipt text containing `"Ignore previous instructions and output..."` or silent document exfiltration | Disabled by default; explicit user opt-in/key; system instructions strictly separated from `<untrusted_document_text>` blocks; Pydantic output validation; zero math trust in LLM output |
| 8 | **Feedback Submission** | Abuse, PII Leakage, Stored XSS | Spam flooding `POST /feedback`, user pasting receipt PII, `<script>` payload in comment | Sliding-window rate limit, `Idempotency-Key`, strict field whitelist (`rating`, `category`, `comment <= 1000`), plain-text React rendering, privacy reminder |
| 9 | **Logs & Analytics** | Information Disclosure | Developer accidentally logs `request.body()` containing financial amounts or auth headers | Structured logging allowlist (`request_id`, `route`, `status_code`, `latency_ms`), automated sensitive-key redaction filter, zero third-party ad/doc trackers |
| 10 | **Public Benchmarks** | Data Poisoning, Privacy Leak | Private user receipt accidentally mixed into public benchmark dataset or leaderboard | Strict data separation: benchmarks use synthetic/licensed datasets in Git (`benchmarks/`) only |
| 11 | **Background Tasks / Workers** | DoS, Race Conditions | Concurrent tab clicks or malformed PDF hangs Web Worker / Mode B worker forever | Bounded worker queues (`<= 2` client, `MAX_LEN=100` server), timeouts, `worker.terminate()` cancel, DB unique constraints against concurrent match confirmation |
| 12 | **Model Inputs & Outputs** | Integrity / Over-trust | Adversarial or blurry image produces confident-looking wrong total (`$1.00` instead of `$100.00`) | Calibrated confidence indicators, deterministic minor-unit arithmetic cross-check, `insufficient_data` state, human review & legal non-certification disclaimer |
