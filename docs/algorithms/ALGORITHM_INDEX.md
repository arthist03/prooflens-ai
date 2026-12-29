# ALGORITHM_INDEX.md — ProofLens AI DSA & Algorithm Registry

Every algorithm introduced in ProofLens AI is documented with its problem statement, reference baseline, optimized algorithm, time/space complexity, trade-offs, and empirical benchmarks (once implemented).

> **Rule:** Never claim an algorithm is faster without measured benchmarks on realistic sizes (`10`, `100`, `1,000`, `10,000`, and `100,000` records where applicable). Never add complex structures (like Tries) unless profiling justifies them.

---

## Planned Algorithm Registry (Phase 0 Baseline)

| ID | Domain | Problem | Baseline Approach | Optimized Approach | Target Phase | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ALG-01 | File Queue | Manage multi-file upload queue & deduplicate identical files | Linear array scan (`O(N^2)` checks) | FIFO queue + SHA-256/metadata Hash Set (`O(1)` avg lookup) | Phase 6 | Planned |
| ALG-02 | Image CV | Binarize uneven-lighting receipt photos | Fixed global threshold (`O(W*H)`) | Grayscale + Adaptive / Otsu histogram thresholding (`O(W*H)`) | Phase 7 | Planned |
| ALG-03 | Image CV | Score image sharpness before OCR | None | Discrete Laplacian variance over pixel matrix (`O(W*H)`) | Phase 7 | Planned |
| ALG-04 | Extraction | Group OCR word boxes into visual lines & columns | Nested pairwise y-overlap scan (`O(W^2)`) | Sort by `y_center` + sweep-line clustering (`O(W log W)`) | Phase 8 | Planned |
| ALG-05 | Editing UX | Revert/reapply manual field corrections | Full state snapshot clone | Bounded Command/Diff Undo-Redo Stacks (`O(1)` push/pop) | Phase 8 | Planned |
| ALG-06 | Verification | Exact monetary reconciliation without float drift | IEEE-754 float math (forbidden) | Integer minor-unit / `Decimal` DAG evaluator (`O(L)` items) | Phase 9 | Planned |
| ALG-07 | Reconciliation | Match `R` receipts against `T` bank transactions | Brute-force `O(R * T)` scan | Amount-bucket Hash Map + Date Binary Search / Two-Pointer Window + Levenshtein/Token similarity + Min-Heap Top-K + Hungarian / Max-Weight Bipartite Matching | Phase 11 | Planned |
| ALG-08 | Caching | Bounded response cache & rate limiting | Uncached DB/compute | Redis TTL cache + LRU eviction + sliding-window / token-bucket limiter | Phase 14 | Planned |
| ALG-09 | Retrieval | Find top evidence chunks for document Q&A | Full keyword scan | Normalized cosine similarity + Top-K Min-Heap | Phase 20 | Planned |
