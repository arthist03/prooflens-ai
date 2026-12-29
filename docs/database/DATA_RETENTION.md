# DATA_RETENTION.md — Retention, Deletion, Backup & Recovery

> **Phase 3 Database Design Deliverable** — Explicit lifecycle boundaries for local browser data, Mode B records, and backups.

---

## 1. Data Retention Matrix

| Data Store / Table | Default Retention | Deletion Mechanism | Notes |
| :--- | :--- | :--- | :--- |
| **Mode A In-Memory Scan State** | Current browser tab only (`0s` after tab close) | Tab close / "Remove document" | Never touches disk or network |
| **Mode A Opt-In IndexedDB** | Until user deletes (`opt-in` default `OFF`) | One-click **"Clear All Local Data"** button wipes all object stores + caches | Zero server involvement |
| **Mode B Temp Uploaded Files** | Seconds (job duration only) | `try/finally` unlink immediately after OCR/verify finishes | Hard max TTL cleanup sweep (`15 min`) for crashed workers |
| **Mode B `processing_jobs` metadata** | `30 days` | Scheduled cleanup query (`DELETE WHERE completed_at < NOW() - INTERVAL '30 days'`) | Contains status/error codes only, zero doc text |
| **Mode B Consented `document_metadata` / `transactions`** | Until user deletes or `expires_at` (`90 days` configurable) | User-triggered `DELETE /api/v1/workspace/data` cascades via `ON DELETE CASCADE` | Disabled unless user opts into Mode B persistence |
| **Anonymous `feedback`** | `365 days` (or aggregated & pruned) | Scheduled prune / manual delete | Contains zero PII or document payloads |
| **`model_versions` / `evaluation_*`** | Permanent (versioned audit history) | Soft-archive (`is_active = FALSE`) | Public synthetic benchmark lineage |

---

## 2. Backup & Recovery Plan

- **Mode A Users:** Users own their exported CSV/XLSX/JSON files locally; ProofLens AI holds zero backups of private documents.
- **Mode B Public Benchmarks & Feedback:**
  - Benchmark definitions, datasets seeds, and `benchmarks.json` live versioned in **Git** (`benchmarks/`), making full benchmark state 100% reproducible from source!
  - Neon Free includes automatic branch/point-in-time recovery (24h window); Cloudflare D1 Free includes **7-day Time Travel**.
  - For self-hosted Docker Compose Mode B, document `pg_dump` backup and `pg_restore` verification commands in Phase 13/25 runbooks.
