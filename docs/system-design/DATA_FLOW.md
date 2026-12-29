# DATA_FLOW.md — End-to-End Sequences & Privacy Boundaries

> **Phase 1 System Design Deliverable** — Explicit sequence flows across Mode A (browser) and Mode B (optional backend).

---

## 1. Diagram 8 — Document Processing Sequence (Mode A Local-First)

```mermaid
sequenceDiagram
    actor User
    participant UI as React Scanner UI
    participant Val as File Validator (Magic Bytes + Limits)
    participant Worker as Web Worker (CV + PDF.js + Tesseract.js)
    participant Verifier as Monetary Verification Engine
    participant IDB as IndexedDB (Opt-In Only)

    User->>UI: Drop receipt image or PDF (or click Sample)
    UI->>Val: Validate MIME, magic bytes, file size, page count
    alt Invalid or oversized file
        Val-->>UI: Specific inline error (e.g., Unsupported type)
    else Valid file
        Val-->>UI: Preview + optional rotate/crop state
        User->>UI: Click Scan (or auto-start)
        UI->>Worker: Post image/PDF buffer (Transferable)
        Worker-->>UI: Progress events (Preprocess -> OCR %)
        Worker-->>UI: OCR text + word bounding boxes + quality score
        UI->>Verifier: Parse fields & check minor-unit math
        Verifier-->>UI: Extracted fields + warnings + confidence flags
        User->>UI: Click field -> highlight bbox / edit value
        opt Explicit local-history consent enabled
            UI->>IDB: Save sanitized record locally
        end
        User->>UI: Export CSV / XLSX / JSON (formula-safe)
    end
```

---

## 2. Diagram 9 — Transaction Reconciliation Sequence (Browser Engine)

```mermaid
sequenceDiagram
    actor User
    participant UI as Reconciliation UI
    participant CSV as CSV Parser & Sanitizer
    participant Norm as Normalizer (Date, Minor Units, Merchant)
    participant Engine as Indexed + Bipartite Matcher
    participant Review as Human Confirmation State

    User->>UI: Import bank/card transaction CSV
    UI->>CSV: Parse rows & map columns (date, amount, description)
    CSV->>Norm: Convert amounts to integer minor units + ISO dates
    Norm->>Engine: Index transactions by amount bucket & sorted date
    Engine->>Engine: Generate candidates -> score similarity -> enforce 1-to-1 match
    Engine-->>UI: Matched, Ambiguous, and Unmatched lists + explanations
    User->>Review: Confirm ambiguous match or resolve conflict manually
    Review-->>UI: Updated reconciliation summary ready for safe export
```

---

## 3. Diagram 10 — Anonymous Feedback Submission Sequence (Mode A -> Mode B)

```mermaid
sequenceDiagram
    actor User
    participant UI as Feedback Page
    participant Schema as Zod Client Validator
    participant API as Mode B API / Cloudflare Worker
    participant Redis as Redis Rate Limiter
    participant DB as PostgreSQL / D1

    User->>UI: Select rating (1-5), error category, optional comment
    Note over UI: Explicit notice: No receipt images, amounts, or email sent
    UI->>Schema: Validate allowed fields & max length
    Schema->>API: POST /api/v1/feedback (Idempotency-Key header)
    API->>Redis: Check IP-hash sliding-window rate limit
    alt Rate limit exceeded
        Redis-->>API: Deny
        API-->>UI: 429 Too Many Requests (Retry-After)
    else Allowed
        API->>API: Strip unexpected keys & sanitize text
        API->>DB: INSERT anonymous feedback row
        DB-->>API: 201 Created (feedback_id)
        API-->>UI: Confirmation state shown to user
    end
```

---

## 4. Untrusted Data Boundary Rules

1. **Untrusted Zone 1 (Uploaded Files):** Checked for magic bytes (`%PDF-`, JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF...WEBP`), size caps, and canvas pixel caps before decoding.
2. **Untrusted Zone 2 (OCR / CSV Text):** Rendered purely via React text nodes (auto-escaped), sanitized for CSV/Excel formula injection on export, and quarantined from system prompts in Phase 20+ optional LLM Q&A.
3. **Trusted Boundary (Mode B API):** Strict Pydantic `extra="forbid"` schemas discard any undocumented fields before validation or storage.
