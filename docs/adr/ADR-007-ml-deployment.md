# ADR-007: ML & DL Deployment Strategy (Python Training -> ONNX Runtime Web)

- **Status:** Accepted (2026-12-29)
- **Context:** ProofLens AI aims to deploy calibrated confidence estimation and optional lightweight image quality/document classification without paying for cloud GPU inference servers.
- **Decision:** Train classical baselines (`Scikit-learn`: Logistic Regression, Random Forest, GBDT + probability calibration) and lightweight `PyTorch` models offline in Mode C, then export winning models that pass cost-benefit gates to **ONNX** for client-side inference via **ONNX Runtime Web** (only if measured improvement justifies bundle size).
- **Alternatives Considered:** Serving PyTorch models solely on FastAPI/GPU servers (costs money, breaks Mode A offline/privacy guarantees), jumping directly to heavy VLMs without deterministic/tabular baselines.
- **Consequences:** Zero server inference cost and full privacy; constrains client ML models to compact architectures (`< 10–15 MB` quantized ONNX) and enforces rigorous ablation discipline.
