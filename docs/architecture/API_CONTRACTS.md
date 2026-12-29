# API_CONTRACTS.md — Canonical Data Contracts & Versioned REST API

> **Phase 2 Software Architecture Deliverable** — Shared JSON/DTO contracts connecting Mode A (TypeScript/Zod), Mode B (FastAPI/Pydantic), and Mode C (Python Benchmarks).

---

## 1. API Versioning Strategy

- **URI Path Versioning:** All backend HTTP endpoints live under `/api/v1/...`.
- **Schema Versioning:** Shared JSON documents (like exported JSON and static `benchmarks.json`) include a top-level `schema_version` string (e.g., `"1.0.0"`).
- **Breaking vs. Non-Breaking Changes:**
  - *Non-breaking (allowed within `v1`):* Adding optional response fields or new optional query parameters.
  - *Breaking (requires `/api/v2`):* Renaming/removing fields, changing monetary representations, or altering required parameters.

---

## 2. Canonical Shared Data Contracts (Domain & Boundary DTOs)

### 2.1 Exact Monetary Amount (`MoneyAmount`)
Never represented as an unguarded JSON number that loses decimal context across currencies:
```json
{
  "minor_units": 2159,
  "currency": "USD",
  "scale": 2,
  "formatted": "21.59"
}
```
*Rule:* `USD`/`EUR`/`INR` use `scale: 2` (`100` minor units = `1` major unit); `JPY` uses `scale: 0`; `BHD`/`KWD` use `scale: 3`. Python computes via `Decimal` and serializes integer minor units + scale identically to TypeScript.

### 2.2 Extracted Field with Traceability (`ExtractedField<T>`)
```json
{
  "value": 2159,
  "raw_text": "$21.59",
  "confidence": 0.91,
  "confidence_source": "calibrated_ml_v1",
  "source": "ocr",
  "edited_by_user": false,
  "bbox": { "page": 1, "x": 0.62, "y": 0.81, "w": 0.14, "h": 0.03 }
}
```
*Rule:* Normalized coordinates `[0..1]` relative to rendered page width/height ensure bounding boxes remain accurate across zoom levels and mobile viewports.

### 2.3 Verification Result (`VerificationReport`)
- `status`: `"verified"` | `"discrepancy"` | `"insufficient_data"`
- `checks`: array of individual check records (`line_items_sum`, `subtotal_tax_total`, `duplicate_check`, `currency_consistency`), each carrying `expected_minor_units`, `observed_minor_units`, `delta_minor_units`, and a plain-language `explanation`.

---

## 3. Mode B REST API Endpoints (`/api/v1`)

| Method & Path | Purpose | Request Body / Params | Response (`200`/`201`) | Privacy & Cache Rules |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/health/live` | Liveness probe | None | `{ "status": "ok", "version": "..." }` | Uncached |
| `GET /api/v1/health/ready` | Readiness probe (DB + Redis) | None | `{ "status": "ok"\|"degraded", "db": "up", "redis": "up"\|"bypass" }` | Uncached |
| `GET /api/v1/benchmarks` | Paginated public benchmark runs | `?page=1&page_size=20&model_version=...` | `{ "items": [...], "total": N, "page": 1, "page_size": 20 }` | Redis `TTL=300s` + static JSON fallback |
| `GET /api/v1/models` | Public model cards & metadata | `?active_only=true` | `{ "items": [...] }` | Redis `TTL=600s` |
| `POST /api/v1/feedback` | Submit anonymous UX/accuracy feedback | `Idempotency-Key` header + `{ "rating": 1..5, "category": "...", "comment": "...", "app_version": "..." }` | `201 { "id": "uuid", "status": "recorded" }` | Rate-limited; zero email/doc payloads; `extra="forbid"` |
| `POST /api/v1/jobs/verify` *(Opt-in Mode B only)* | Optional server-side processing job | Multipart synthetic/consented doc (`<= 10 MB`) | `202 { "job_id": "uuid", "status": "queued" }` | Disabled unless explicitly enabled; ephemeral temp file deleted after run |
| `GET /api/v1/jobs/{job_id}` *(Opt-in Mode B only)* | Poll optional job status | Path `job_id` | `{ "job_id": "...", "status": "...", "result": {...} }` | Short-lived Redis metadata (`TTL=3600s`, no raw doc text cached) |

---

## 4. Pagination & Filtering Contract

All list endpoints follow a deterministic offset/limit envelope (capped at `page_size <= 100` to prevent unbounded DB reads):
```json
{
  "items": [],
  "page": 1,
  "page_size": 20,
  "total": 0,
  "has_next": false
}
```
