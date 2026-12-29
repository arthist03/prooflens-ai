# INDEXING.md — PostgreSQL Index Design

> **Phase 3 Database Design Deliverable** — Every index maps directly to a real query pattern; no blind indexing on write-heavy columns.

---

## 1. Planned Index Inventory

| Table | Index Name | Columns & Type | Purpose & Query Pattern |
| :--- | :--- | :--- | :--- |
| `feedback` | `idx_feedback_created_at_desc` | `(created_at DESC)` B-Tree | Paginated admin/aggregate feedback timeline (`ORDER BY created_at DESC LIMIT 20`) |
| `feedback` | `idx_feedback_category` | `(category, created_at DESC)` B-Tree | Filter aggregate metrics by error category (`ocr_accuracy`, `math_check`) |
| `evaluation_runs` | `idx_eval_runs_model_created` | `(model_version_id, created_at DESC)` B-Tree | Fetch latest benchmark runs per model version cleanly without filesort |
| `evaluation_metrics` | `idx_eval_metrics_run_id` | `(evaluation_run_id)` B-Tree (covered by `UNIQUE(evaluation_run_id, metric_name)`) | Join all metrics for a benchmark run without N+1 scans |
| `model_versions` | `idx_model_versions_active` | `(task_type) WHERE is_active = TRUE` **Partial B-Tree** | Instant `O(log N)` lookup of active production models while ignoring historical experiments |
| `document_metadata` | `idx_docs_user_sha256` | `(user_id, file_sha256)` B-Tree | Exact duplicate document detection scoped strictly to the owning `user_id` |
| `document_metadata` | `idx_docs_expires_at` | `(expires_at) WHERE expires_at IS NOT NULL` **Partial B-Tree** | Fast retention cleanup sweep for expiring temporary metadata rows |
| `transactions` | `idx_tx_user_amount_date` | `(user_id, amount_minor_units, tx_date)` Composite B-Tree | Fast reconciliation candidate lookup (`WHERE user_id = $1 AND amount_minor_units = $2 AND tx_date BETWEEN ...`) |
| `reconciliation_matches` | `uq_recon_confirmed_tx` | `(transaction_id) WHERE confirmed_by_user = TRUE` **Partial Unique Index** | **Database-level invariant:** guarantees a transaction cannot be double-confirmed to two different receipts! |
| `reconciliation_matches` | `uq_recon_confirmed_doc` | `(document_id) WHERE confirmed_by_user = TRUE` **Partial Unique Index** | Enforces 1-to-1 confirmed matching at DB level unless split-payments are explicitly modeled later |
| `processing_jobs` | `idx_jobs_user_status` | `(user_id, status, created_at DESC)` B-Tree | Poll active jobs per user and count concurrent jobs for backpressure |

---

## 2. Why We Avoid Over-Indexing

Every extra index slows `INSERT`/`UPDATE` writes and increases WAL + RAM footprint (especially important on Neon's `1 GB` / Cloudflare D1's `500 MB` free storage caps). JSONB GIN indexes (`checks_json`, `model_card_json`) are **deferred** unless real queries filter inside nested JSON keys.
