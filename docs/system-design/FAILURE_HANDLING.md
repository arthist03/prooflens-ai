# FAILURE_HANDLING.md — Error Handling, Retries & Graceful Degradation

> **Phase 1 System Design Deliverable** — Designing for real-world failures without silent data loss or broken core functionality.

---

## 1. Failure Mode Matrix & Graceful Degradation

| Failure Scenario | Impact Without Mitigation | ProofLens AI Recovery Strategy |
| :--- | :--- | :--- |
| **Mode B Backend Unreachable / Sleeping** | User cannot open app or view benchmarks | **Mode A unaffected.** Scanner, OCR, verification, reconciliation, and export all run offline/client-side; `/benchmarks` falls back to static CDN `benchmarks.json`. |
| **Redis Unavailable / Timeout** | `/benchmarks` and `/feedback` throw `500` errors | **Bypass cache & fail open safely:** Read directly from PostgreSQL (`X-Cache: BYPASS`) and fall back to lightweight in-process rate limiter; log warning once without stack spam. |
| **PostgreSQL Unavailable** | Feedback/dynamic metadata fails | Return structured `503 Service Unavailable` with `Retry-After` on write endpoints; Mode A local workflow and static benchmarks continue uninterrupted. |
| **Web Worker OOM / Crash / Hang** | Browser tab freezes indefinitely | Enforced pixel/file size limits; user-triggered Cancel calls `worker.terminate()` and cleanly respawns a fresh worker; UI shows explicit retry button. |
| **Corrupted / Disguised File** | Decoder throws uncaught exception | Magic-byte pre-check rejects mismatched files upfront; decoder wrapped in typed error boundary showing actionable message without clearing other queued files. |
| **OCR Produces Garbage / Missing Tax** | Verifier falsely flags math errors | Missing required fields emit `insufficient_data` instead of `arithmetic_error`; low-confidence fields highlighted for human editing. |
| **Optional AI / VLM Timeout or Malformed JSON** | Pipeline crashes or hallucinates totals | Bounded timeout (`15s`), strict schema validation, max `2` retries, and **automatic fallback to deterministic parser** (never block user workflow). |

---

## 2. Diagram 11 — Failure Recovery & Graceful Degradation Flow

```mermaid
flowchart TD
    Start["User Action / API Request"] --> IsModeA{"Core Mode A Task (Scan / Verify / Reconcile / Export)?"}
    IsModeA -->|"Yes"| RunWorker["Execute in Local Web Worker"]
    RunWorker --> WorkerOK{"Success?"}
    WorkerOK -->|"Yes"| Done["Show Verified Result + Highlight BBoxes"]
    WorkerOK -->|"Timeout / Cancel / Corrupt File"| RecoverWorker["Terminate & Respawn Worker / Show Typed Error + Retry"]

    IsModeA -->|"No (Optional Mode B API)"| CheckBackend{"Backend Reachable?"}
    CheckBackend -->|"No"| StaticFallback["Use Static Benchmarks JSON / Queue Feedback Retry Notice"]
    CheckBackend -->|"Yes"| CheckRedis{"Redis Healthy?"}
    CheckRedis -->|"No"| BypassRedis["Log Degraded Warning -> Query DB Directly"]
    CheckRedis -->|"Yes"| CacheOrLimit["Normal Cache-Aside & Rate Limit Flow"]
    BypassRedis --> DBOK{"DB Healthy?"}
    CacheOrLimit --> DBOK
    DBOK -->|"Yes"| SuccessAPI["200 / 201 Structured JSON"]
    DBOK -->|"No"| Safe503["503 Structured Error + Retry-After (Mode A Unaffected)"]
```

---

## 3. Retry Strategy & Circuit Breaking

- **Exponential Backoff with Jitter (Idempotent Calls Only):**
  - Retry only transient network/`503`/`429` errors on idempotent `GET` requests or `POST` requests carrying an `Idempotency-Key`.
  - Formula: `delay = min(max_delay, base_delay * 2^attempt) + random_jitter(0..250ms)`, max `3` attempts (`0.5s`, `1s`, `2s`).
  - Never blindly retry `400` validation errors or `413` payload-too-large errors.
- **Short Timeouts Everywhere:**
  - Redis connect/command timeout: `<= 500 ms` (better to bypass Redis in `0.5s` than hang a request for `30s`).
  - Optional external AI provider timeout: `<= 15s` with immediate deterministic fallback.
- **No Silent Failures:** Every recoverable failure surfaces a plain-language UI banner with what failed, why, and a concrete next step (`Retry`, `Download Locally`, or `Edit Manually`).
