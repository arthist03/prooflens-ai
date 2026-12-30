# Research Report & Ablation Methodology

## Research Question
Can deterministic verification, image quality features, and calibrated confidence estimation reduce incorrectly accepted document fields without requiring a substantially larger AI model?

## Experimental Protocol
- **Corpus:** `benchmarks/datasets/optical_corpus_v1` (360 Pillow-rendered optical grayscale receipt scans across **36 strictly disjoint merchant templates**: `230` train / `50` val / `80` untouched held-out test, zero template overlap).
- **Ablation Ladder:**
  - **Experiment A:** Raw OCR confidence threshold (`0.70`) without CV preprocessing.
  - **Experiment B:** CV preprocessing + normalized contrast/sharpness features.
  - **Experiment C:** `+ Deterministic arithmetic verification` rule penalty (`Subtotal + Tax = Total`).
  - **Experiments D1–D4:** Logistic Regression, Decision Tree, Random Forest, HistGradientBoosting.
  - **Experiment E:** Platt-Sigmoid `CalibratedClassifierCV` on HistGradientBoosting (`threshold = 0.75`).
  - **Experiment F:** Compact `TinyReceiptCNN` trained in PyTorch (`64x64` grayscale) and exported to `ONNX Runtime`.
- **Reproducible Command:** `cd ml && uv run python ../benchmarks/experiments/run_benchmarks.py`
- **Live Output Artifact:** `benchmarks/results/latest_benchmark.json` (also published statically to `frontend/public/benchmarks/latest.json` and served live on `/benchmarks`).
