# ERROR_HANDLING.md — Error Contracts & Classification

> **Phase 2 Software Architecture Deliverable** — Consistent, safe, actionable errors across Mode A Workers and Mode B FastAPI.

---

## 1. Canonical Error Envelope (Mode B JSON & Worker Messages)

Every API error and Web Worker failure returns a uniform structure—never raw Python stack traces, SQL errors, or sensitive input echoes:

```json
{
  "error": {
    "code": "VALIDATION_UNSUPPORTED_FILE",
    "message": "Unsupported file format. Please upload PNG, JPEG, WebP, or PDF.",
    "retryable": false,
    "request_id": "req_9f2a1c",
    "details": [
      { "field": "file", "reason": "Magic bytes do not match declared image/pdf MIME type." }
    ]
  }
}
```

---

## 2. Standard Error Taxonomy & HTTP Mapping

| Error Code | Category | HTTP Status | Retryable | User-Facing Action |
| :--- | :--- | :---: | :---: | :--- |
| `VALIDATION_INVALID_INPUT` | Client input / Zod / Pydantic | `422` | No | Highlight exact invalid form field |
| `VALIDATION_UNSUPPORTED_FILE` | Magic-byte / MIME mismatch | `415` | No | Reject file cleanly; keep rest of batch intact |
| `VALIDATION_FILE_TOO_LARGE` | Exceeds size/pixel/page cap | `413` | No | Explain limit (e.g., max `10 MB` / `10 pages`) |
| `RATE_LIMIT_EXCEEDED` | Redis sliding-window trigger | `429` | Yes (`Retry-After`) | Show cooldown countdown |
| `RESOURCE_NOT_FOUND` | Unknown benchmark/job ID | `404` | No | Show empty/not-found state |
| `JOB_CANCELLED_BY_USER` | Worker terminated via Abort/Cancel | `N/A` (Client) | Yes | Allow immediate re-run |
| `OCR_LOW_QUALITY_OR_EMPTY` | Zero text extracted from image | `N/A` / `200` partial | Yes | Suggest rotate/crop or manual entry |
| `DEPENDENCY_UNAVAILABLE` | PostgreSQL or optional AI down | `503` | Yes (with jitter) | Fall back to Mode A local/static mode |
| `INTERNAL_UNEXPECTED_ERROR` | Unhandled server exception | `500` | Yes | Log internally with `request_id`; return generic safe message |

---

## 3. Error Handling Rules

1. **No Raw Input Echoing on Financial Routes:** Validation details name the *field* and *constraint*, never echoing raw bank CSV rows or receipt numbers into logs or error payloads.
2. **Typed Discriminated Unions in TypeScript:** Worker and domain services return `{ ok: true, data } | { ok: false, error }` for expected failures (invalid CSV, cancelled OCR) rather than throwing untyped strings.
3. **FastAPI Global Exception Handlers:** Translate `RequestValidationError`, `DomainError`, `RateLimitError`, and unexpected `Exception` into the single canonical `ErrorResponse` schema.
