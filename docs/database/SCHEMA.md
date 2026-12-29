# SCHEMA.md — PostgreSQL Logical & Physical Schema

> **Phase 3 Database Design Deliverable** — Exact numeric precision, constraints, and zero default cloud document persistence.

---

## 1. Monetary Representation Rule

**Never use `FLOAT`, `REAL`, or `DOUBLE PRECISION` for financial amounts.**
Every monetary value uses:
- `amount_minor_units BIGINT` (exact integer in smallest unit, e.g., `$21.59` -> `2159`, `¥1500` -> `1500`)
- `currency_code CHAR(3)` (`USD`, `INR`, `EUR`, `JPY`, `BHD`, etc.)
- `currency_scale SMALLINT CHECK (currency_scale BETWEEN 0 AND 4)` (`2` for USD/INR/EUR, `0` for JPY, `3` for BHD)
- When decimal precision is needed in SQL aggregations or ML metrics, use `NUMERIC(19, 4)` or `NUMERIC(6, 5)`.

---

## 2. Public & Evaluation Tables (Required for Mode B / Feedback)

### 2.1 `feedback`
Stores strictly anonymous product feedback. Contains **zero** email, receipt text, or amounts.
```sql
CREATE TABLE feedback (
    id UUID PRIMARY KEY,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    category VARCHAR(40) NOT NULL CHECK (category IN ('ocr_accuracy', 'math_check', 'reconciliation', 'ui_ux', 'performance', 'other')),
    comment VARCHAR(1000),
    app_version VARCHAR(32) NOT NULL,
    idempotency_key VARCHAR(64) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 2.2 `model_versions`
```sql
CREATE TABLE model_versions (
    id UUID PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    version VARCHAR(32) NOT NULL,
    task_type VARCHAR(40) NOT NULL CHECK (task_type IN ('ocr', 'field_reliability', 'doc_classifier', 'reconciler', 'vlm')),
    artifact_sha256 CHAR(64),
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    model_card_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (name, version)
);
```

### 2.3 `evaluation_runs` & `evaluation_metrics`
```sql
CREATE TABLE evaluation_runs (
    id UUID PRIMARY KEY,
    model_version_id UUID NOT NULL REFERENCES model_versions(id) ON DELETE RESTRICT,
    dataset_version VARCHAR(40) NOT NULL,
    split_name VARCHAR(32) NOT NULL CHECK (split_name IN ('validation', 'held_out_test', 'ablation')),
    status VARCHAR(24) NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
    sample_count INTEGER NOT NULL CHECK (sample_count > 0),
    hardware_profile VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE evaluation_metrics (
    id UUID PRIMARY KEY,
    evaluation_run_id UUID NOT NULL REFERENCES evaluation_runs(id) ON DELETE CASCADE,
    metric_name VARCHAR(64) NOT NULL,
    metric_value NUMERIC(12, 6) NOT NULL,
    ci_lower NUMERIC(12, 6),
    ci_upper NUMERIC(12, 6),
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    UNIQUE (evaluation_run_id, metric_name)
);
```

---

## 3. Optional Mode B Consented Workspace Tables

*Populated **only** in self-hosted Mode B or when a user explicitly enables authenticated workspace persistence. No raw receipt images or bank CSV files are stored in the database.*

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    email_hash CHAR(64) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64) UNIQUE,
    status VARCHAR(24) NOT NULL CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
    mode VARCHAR(24) NOT NULL CHECK (mode IN ('deterministic', 'ml_calibrated', 'optional_vlm')),
    error_code VARCHAR(48),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE document_metadata (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id UUID REFERENCES processing_jobs(id) ON DELETE SET NULL,
    file_sha256 CHAR(64) NOT NULL,
    mime_type VARCHAR(64) NOT NULL,
    page_count SMALLINT NOT NULL CHECK (page_count BETWEEN 1 AND 50),
    persistence_consented BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ
);

CREATE TABLE extraction_versions (
    id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES document_metadata(id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL CHECK (version_no >= 1),
    extractor_type VARCHAR(32) NOT NULL CHECK (extractor_type IN ('ocr_deterministic', 'manual_edit', 'optional_vlm')),
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    currency_scale SMALLINT NOT NULL DEFAULT 2 CHECK (currency_scale BETWEEN 0 AND 4),
    subtotal_minor_units BIGINT,
    discount_minor_units BIGINT,
    tax_minor_units BIGINT,
    total_minor_units BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, version_no)
);

CREATE TABLE extracted_fields (
    id UUID PRIMARY KEY,
    extraction_version_id UUID NOT NULL REFERENCES extraction_versions(id) ON DELETE CASCADE,
    field_name VARCHAR(40) NOT NULL,
    normalized_value TEXT,
    amount_minor_units BIGINT,
    confidence_score NUMERIC(5, 4) CHECK (confidence_score BETWEEN 0 AND 1),
    bbox_json JSONB,
    edited_by_user BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE verification_results (
    id UUID PRIMARY KEY,
    extraction_version_id UUID NOT NULL UNIQUE REFERENCES extraction_versions(id) ON DELETE CASCADE,
    status VARCHAR(24) NOT NULL CHECK (status IN ('verified', 'discrepancy', 'insufficient_data')),
    discrepancy_minor_units BIGINT NOT NULL DEFAULT 0,
    checks_json JSONB NOT NULL
);

CREATE TABLE transactions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tx_date DATE NOT NULL,
    currency_code CHAR(3) NOT NULL,
    currency_scale SMALLINT NOT NULL CHECK (currency_scale BETWEEN 0 AND 4),
    amount_minor_units BIGINT NOT NULL,
    merchant_normalized VARCHAR(160) NOT NULL,
    row_hash CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, row_hash)
);

CREATE TABLE reconciliation_matches (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES document_metadata(id) ON DELETE CASCADE,
    transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    match_status VARCHAR(24) NOT NULL CHECK (match_status IN ('proposed', 'ambiguous', 'confirmed', 'rejected')),
    similarity_score NUMERIC(5, 4) NOT NULL CHECK (similarity_score BETWEEN 0 AND 1),
    explanation TEXT NOT NULL,
    confirmed_by_user BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(48) NOT NULL,
    resource_type VARCHAR(48) NOT NULL,
    resource_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 4. Tables Intentionally Omitted

- **No `raw_document_blobs` table:** Binary uploads never reside inside PostgreSQL or persistent cloud object storage by default.
- **No `user_sessions` table in Phase 3 MVP:** Optional Mode B auth will use short-lived stateless HMAC/JWT or secure session tokens verified in Phase 12/23 without storing raw tokens in plain text.
