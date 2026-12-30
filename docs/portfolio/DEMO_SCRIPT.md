# ProofLens AI — Live Product Demo Script (3 Minutes)

1. **[0:00–0:35] Hook & Positioning:** Open ProofLens AI (`/`) and click **Guided tour** or **Try sample documents**. Highlight why ProofLens AI processes sensitive receipts locally inside the browser at `$0` hosting cost.
2. **[0:35–1:15] CV + OCR + Source Highlighting:** Run OCR on `sample_northstar_882.png`, show Laplacian sharpness scoring, click **Total Amount**, show the amber `[0..1]` source bounding box on the receipt, and point out the `+$1.40` overcharge detected by exact integer minor-unit math.
3. **[1:15–2:00] Safe Export & Q&A:** Click **Export Excel (.xlsx)** / **Export CSV** (explaining formula-injection neutralization), then ask **Which receipts have discrepancies?** in Evidence-Grounded Document Q&A.
4. **[2:00–2:40] 1-to-1 Bank Reconciliation (`/reconcile`):** Load the bank CSV statement, click **Run 1-to-1 reconciliation**, show the matched receipts vs the unmatched `$19.99 CloudDrive` bank charge leak, and run the live Brute-Force vs Indexed+Hungarian benchmark.
5. **[2:40–3:00] Reproducible ML Benchmarks (`/benchmarks`) & Privacy:** Open `/benchmarks` showing held-out Scikit-learn calibration + PyTorch CNN ONNX results, and return to Privacy controls demonstrating **Clear all local data**.
