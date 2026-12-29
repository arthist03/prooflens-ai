# ER_DIAGRAM.md — Database Necessity Review & Entity-Relationship Design

> **Phase 3 Database Design Deliverable** — Design only; SQLAlchemy models and Alembic migrations begin in Phase 13.

---

## 1. Does the Public MVP (Mode A) Require a Backend Database?

**No.** Core ProofLens AI Mode A (upload, preprocess, OCR, extract, verify, reconcile, export) runs **100% locally in the browser** with zero backend database dependency:
- Active scans live in ephemeral browser memory (`ArrayBuffer` / React state).
- Optional user history lives locally in browser **IndexedDB** only if the user explicitly opts in.
- Public `/benchmarks` data can be served as immutable static JSON from Cloudflare Pages CDN.

A backend relational database (**PostgreSQL** in Mode B self-hosted/Neon, or lightweight **Cloudflare D1** for edge feedback) is introduced only for:
1. **Public / Anonymous Product Data:** `feedback`, `model_versions`, `evaluation_runs`, `evaluation_metrics`.
2. **Optional Self-Hosted / Explicitly Consented Mode B Workspaces:** `users`, `processing_jobs`, `document_metadata`, `extraction_versions`, `extracted_fields`, `verification_results`, `transactions`, `reconciliation_matches`, `audit_events`.

---

## 2. Data Domain Separation (Zero Leakage Boundary)

| Domain | Tables / Stores | Who Accesses | Contains User Financial Data? |
| :--- | :--- | :--- | :---: |
| **Local Browser Store** | IndexedDB (`local_scans`, `local_prefs`) | User's own browser only | Yes (opt-in, local-only) |
| **Public Evaluation & Feedback** | `model_versions`, `evaluation_runs`, `evaluation_metrics`, `feedback` | Public read / anonymous write | **NEVER** (synthetic datasets + anonymous UX ratings only) |
| **Optional Consented Mode B** | `users`, `processing_jobs`, `document_metadata`, `extraction_versions`, `extracted_fields`, `verification_results`, `transactions`, `reconciliation_matches`, `audit_events` | Authenticated workspace owner only | Only when user explicitly opts into Mode B self-hosted/consented persistence |

---

## 3. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    model_versions ||--o{ evaluation_runs : "evaluated_in"
    evaluation_runs ||--o{ evaluation_metrics : "records"

    users ||--o{ processing_jobs : "submits"
    users ||--o{ document_metadata : "owns_consented"
    users ||--o{ transactions : "imports_consented"
    users ||--o{ audit_events : "triggers"

    processing_jobs ||--o| document_metadata : "produces"
    document_metadata ||--o{ extraction_versions : "has_versions"
    extraction_versions ||--o{ extracted_fields : "contains"
    extraction_versions ||--o| verification_results : "verified_by"
    document_metadata ||--o{ reconciliation_matches : "matched_to"
    transactions ||--o{ reconciliation_matches : "reconciled_with"

    model_versions {
        uuid id PK
        varchar name
        varchar version
        varchar task_type
        boolean is_active
        timestamptz created_at
    }
    evaluation_runs {
        uuid id PK
        uuid model_version_id FK
        varchar dataset_version
        varchar split_name
        varchar status
        timestamptz created_at
    }
    evaluation_metrics {
        uuid id PK
        uuid evaluation_run_id FK
        varchar metric_name
        numeric metric_value
        jsonb metadata_json
    }
    feedback {
        uuid id PK
        smallint rating
        varchar category
        varchar comment
        varchar app_version
        varchar idempotency_key UK
        timestamptz created_at
    }
    users {
        uuid id PK
        varchar email_hash UK
        boolean is_active
        timestamptz created_at
    }
    processing_jobs {
        uuid id PK
        uuid user_id FK
        varchar idempotency_key UK
        varchar status
        varchar mode
        timestamptz created_at
        timestamptz completed_at
    }
    document_metadata {
        uuid id PK
        uuid user_id FK
        varchar sha256_hash
        varchar mime_type
        integer page_count
        boolean persistence_consented
        timestamptz expires_at
    }
    extraction_versions {
        uuid id PK
        uuid document_id FK
        integer version_no
        varchar extractor_type
        varchar currency_code
        smallint currency_scale
        bigint total_minor_units
    }
    extracted_fields {
        uuid id PK
        uuid extraction_version_id FK
        varchar field_name
        text normalized_value
        bigint amount_minor_units
        numeric confidence_score
        boolean edited_by_user
    }
    verification_results {
        uuid id PK
        uuid extraction_version_id FK
        varchar status
        bigint discrepancy_minor_units
        jsonb checks_json
    }
    transactions {
        uuid id PK
        uuid user_id FK
        date tx_date
        varchar currency_code
        smallint currency_scale
        bigint amount_minor_units
        varchar merchant_normalized
        varchar row_hash
    }
    reconciliation_matches {
        uuid id PK
        uuid document_id FK
        uuid transaction_id FK
        varchar match_status
        numeric similarity_score
        boolean confirmed_by_user
    }
    audit_events {
        uuid id PK
        uuid user_id FK
        varchar event_type
        varchar resource_type
        uuid resource_id
        timestamptz created_at
    }
```

---

## 4. Normalization & ACID Guarantees

- **3NF Compliance:** Model metadata lives once in `model_versions`, referenced by `evaluation_runs` -> `evaluation_metrics` (no duplicate model descriptions across metric rows). Extraction revisions separate `document_metadata` (file identity) from `extraction_versions` (OCR vs manual edit revisions) and `extracted_fields`.
- **ACID Guarantees:**
  - **Atomicity:** Confirming a `reconciliation_match` and logging an `audit_events` row commit in one SQL transaction—never half-applied.
  - **Consistency:** `CHECK` constraints enforce `rating BETWEEN 1 AND 5`, `currency_scale BETWEEN 0 AND 4`, `confidence_score BETWEEN 0 AND 1`, and unique 1-to-1 confirmed match constraints.
  - **Isolation:** Default `READ COMMITTED` with `SELECT ... FOR UPDATE` or unique partial indexes preventing double-confirming the same transaction to two receipts concurrently.
  - **Durability:** PostgreSQL WAL ensures committed benchmark runs and feedback survive restarts.
