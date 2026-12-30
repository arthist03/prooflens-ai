# ALGORITHM_INDEX.md — ProofLens AI DSA & Algorithm Registry

Every algorithm introduced in ProofLens AI is documented with its problem statement, reference baseline, optimized algorithm, time/space complexity, trade-offs, and empirical benchmarks (once implemented).

> **Rule:** Never claim an algorithm is faster without measured benchmarks on realistic sizes (`10`, `100`, `1,000`, `10,000`, and `100,000` records where applicable). Never add complex structures (like Tries) unless profiling justifies them.

---

## Algorithm Registry

| ID | Domain | Problem | Baseline Approach | Optimized Approach | Milestone | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ALG-01 | File Queue | Manage multi-file upload queue & deduplicate identical files | Linear array scan (`O(N^2)` checks) | FIFO queue + `Map<id, doc>` + SHA-256 `Set` (`O(1)` avg lookup) | Core Browser MVP | **Implemented & Tested** (`uploadQueue.ts`) |
| ALG-02 | Image CV | Binarize uneven-lighting receipt photos | Fixed/naive window (`O(W*H*r^2)`, `389.8 ms` at `640x480` r=15) | 2D Integral Image Adaptive Mean (`O(W*H)`, `2.12 ms`) + Otsu (`O(W*H+256)`) | Core Browser MVP | **Implemented & Tested** (`imageProcessing.ts`) |
| ALG-03 | Image CV | Score image sharpness before OCR | None | Discrete `3x3` Laplacian variance + brightness/contrast (`O(W*H)`) | Core Browser MVP | **Implemented & Tested** (`imageProcessing.ts`) |
| ALG-04 | Extraction | Group OCR word boxes into visual lines & columns | Nested pairwise y-overlap scan (`O(W^2)`) | Sort by `y_center` + O(1) running-mean sweep-line clustering (`O(W log W)`, `1.58 ms` at 1k words, `5.92 ms` at 10k words) | Core Browser MVP | **Implemented & Tested** (`structuredExtractor.ts`) |
| ALG-05 | Editing UX | Revert/reapply manual field corrections | Full state snapshot clone | Bounded `50`-step Undo/Redo Stacks (`O(1)` push/pop) | Core Browser MVP | **Implemented & Tested** (`extractionSchema.ts`) |
| ALG-06 | Verification | Exact monetary reconciliation without float drift | IEEE-754 float math (forbidden) | Integer minor-unit / `Decimal` DAG evaluator (`O(L)` items) + cross-doc hash duplicate buckets (`O(D)`) | Core Browser MVP | **Implemented & Tested** (`verificationEngine.ts`, `duplicateDetector.ts`) |
| ALG-07 | Reconciliation | Match `R` receipts against `T` bank transactions | Brute-force `O(R * T)` scan (`25.79 ms` at 1k pairs) | Amount-bucket Hash Map + Date Binary Search + Levenshtein/Jaccard + Min-Heap Top-K + Hungarian 1-to-1 Matching (`9.19 ms` at 1k, `108.24 ms` at 10k pairs) | Reconciliation | **Implemented & Tested** (`reconciliationEngine.ts`) |
| ALG-08 | Caching | Bounded response cache & rate limiting | Uncached DB/compute (`3.628 ms` median) | Redis Cache-Aside + jittered TTL + `INCR/EXPIRE` limiter (`0.123 ms` warm hit, `29.5x` speedup + graceful fallback) | Full-Stack Mode B | **Implemented & Tested** (`redis_service.py`) |
| ALG-09 | Retrieval | Find top evidence chunks for document Q&A | Full keyword scan | Normalized cosine similarity + Top-K Min-Heap (`O(N log K)`) + deterministic integer math routing | GenAI & RAG | **Implemented & Tested** (`qa_engine.py`, `documentQa.ts`) |
