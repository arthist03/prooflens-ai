# COMPLEXITY_ANALYSIS.md — ProofLens AI Algorithm Complexity & Empirical Analysis

This document records Big-O bounds, space trade-offs, and actual Node v24 measurements across ProofLens AI's core algorithms.

## Summary Table

| ID | Operation | Baseline | Baseline Time | Optimized Approach | Optimized Time | Space |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ALG-01 | File queue dedup | Array scan | `O(N^2)` | FIFO + `Map` + SHA-256 `Set` | `O(1)` avg/file | `O(N)` |
| ALG-02 | Adaptive thresholding | Window loop | `O(W * H * r^2)` (`389.8 ms` @ 640x480 r=15) | 2D Integral Image Summed Area Table | `O(W * H)` (`2.12 ms` @ 640x480) | `O(W * H)` (`Float64Array` / `Int32Array`) |
| ALG-03 | Image sharpness | — | — | Discrete `3x3` Laplacian variance | `O(W * H)` | `O(W * H)` |
| ALG-04 | Spatial OCR lines | Pairwise Y check | `O(W^2)` (`1.22 ms` @ 1k, `6.83 ms` @ 10k) | `y_center` sort + `O(1)` running-mean sweep | `O(W log W)` (`1.58 ms` @ 1k, `5.92 ms` @ 10k) | `O(W)` |
| ALG-05 | Edit Undo/Redo | Deep diff | `O(F)` | Bounded dual stacks (`maxDepth=50`) | `O(1)` push/pop | `O(50 * F)` |
| ALG-06 | Arithmetic DAG audit | Float sums (unsafe) | `O(L + T)` | Exact integer minor-unit evaluator | `O(L + T)` | `O(L + T)` |
| ALG-07 | Bank-to-receipt match | Brute-force greedy | `O(R * T)` (`25.79 ms` @ 1k) | Amount Hash Map + Date Binary Search + Top-K Min-Heap + Component Hungarian | `O(T log T + R(log T + K) + sum(C_i^3))` (`9.19 ms` @ 1k, `108.24 ms` @ 10k) | `O(R + T)` |

## Key Engineering Insights
1. **When NOT to optimize blindly:** At `W <= 1,000` words on a single receipt, `ALG-04` sweep-line (`1.58 ms`) and pairwise checks (`1.22 ms`) perform similarly; sweep-line prevents quadratic blowup at multi-page scale (`>= 5,000` tokens).
2. **Catching hidden quadratic loops:** Initial `ALG-04` benchmarks revealed an inner `.reduce()` recomputing cluster centroids (`O(C^2)`), eliminated via an `O(1)` accumulator (`clusterSumY`).
3. **Component decomposition for Hungarian matching:** Running `O(V^3)` Kuhn-Munkres directly across `10,000 x 10,000` matrices (`10^12` steps) is infeasible in a browser, whereas indexing exact amount/date candidates and decomposing into small bipartite connected components matches `10,000` receipts in `108.24 ms`.
