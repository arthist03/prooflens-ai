# QUERY_OPTIMIZATION.md — Query Plans, Pooling & N+1 Prevention

> **Phase 3 Database Design Deliverable** — Concrete SQL patterns, pooling configuration, and concurrency controls.

---

## 1. Critical Queries & Optimization Strategy

### Q1: Fetch Public Benchmark Summary (`GET /api/v1/benchmarks`)
- **Pattern:** Join `evaluation_runs` -> `model_versions` + batch-load `evaluation_metrics`.
- **N+1 Prevention:** **Never** loop over `evaluation_runs` issuing `SELECT * FROM evaluation_metrics WHERE evaluation_run_id = ?` per run (`1 + N` queries). Instead use SQLAlchemy `selectinload(EvaluationRun.metrics)` or a single `WHERE evaluation_run_id = ANY($1)` query (`2` queries total regardless of page size!).
- **Expected Plan:** Index Scan on `idx_eval_runs_model_created` + Hash/Nested-Loop Join against `model_versions` PK + Index Scan on `evaluation_metrics(evaluation_run_id)`.

### Q2: Candidate Transaction Lookup (`reconciliation`)
- **Pattern:**
  ```sql
  SELECT id, tx_date, amount_minor_units, merchant_normalized
  FROM transactions
  WHERE user_id = $1
    AND amount_minor_units BETWEEN $2 AND $3
    AND tx_date BETWEEN $4 AND $5;
  ```
- **Index Used:** `idx_tx_user_amount_date` narrows rows by `user_id` -> `amount_minor_units` -> `tx_date` in `O(log N + K)` instead of scanning every user's historical ledger.

### Q3: Safe 1-to-1 Match Confirmation (Concurrency Control)
- **Race Condition Prevented:** Two browser tabs click "Confirm Match" on the same bank transaction simultaneously.
- **Protection:** Execute inside a transaction (`BEGIN ... COMMIT`) backed by partial unique index `uq_recon_confirmed_tx`:
  - First transaction commits `confirmed_by_user = TRUE`.
  - Second concurrent transaction hits `UniqueViolation` -> mapped cleanly to HTTP `409 Conflict` (`"Transaction already reconciled"`), zero silent double-assignment.

---

## 2. Pagination Strategy

- **Public `/benchmarks`:** Offset/limit capped at `page_size <= 100` (table has tens to low thousands of benchmark runs, so offset cost is negligible and page numbers are UX-friendly).
- **Large Transaction Lists (Mode B):** Keyset (cursor) pagination `(tx_date, id) < ($cursor_date, $cursor_id) ORDER BY tx_date DESC, id DESC LIMIT 50` avoids `O(offset)` row skipping on `100,000+` transactions.

---

## 3. Connection Pooling & Timeouts

- **SQLAlchemy Async Pool (Mode B):**
  - `pool_size=5`, `max_overflow=10` (stays well under Neon/Supabase free-tier connection limits).
  - `pool_pre_ping=True` (recovers cleanly after Neon's 5-minute scale-to-zero idle sleep!).
  - `statement_timeout=5000ms` (prevents runaway queries from exhausting DB compute units).
- **Benchmark Verification Plan (Phase 13):** Every query above will be verified with real `EXPLAIN (ANALYZE, BUFFERS)` output in Phase 13 before marking optimization complete.
