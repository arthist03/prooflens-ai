# ProofLens AI — Engineering Case Study

## Problem Statement
Individuals and small businesses routinely overpay on vendor bills, miscalculated taxes, duplicate invoice claims, and forgotten card charges—yet commercial auditing SaaS platforms require monthly fees and upload sensitive financial records to remote servers.

## Architectural Design
ProofLens AI solves this with a strict three-mode separation:
1. **Mode A (Public Browser Application — `$0/month`):** React 18 + strict TypeScript + Web Workers (`Tesseract.js`, `PDF.js`, pure TS `O(W*H)` integral-image thresholding) + exact integer minor-unit audit + bipartite bank CSV reconciliation + dependency-free PKZIP `.xlsx` export + opt-in IndexedDB history.
2. **Mode B (Optional Self-Hosted Backend):** FastAPI modular monolith + SQLAlchemy 2.0/Alembic (`PostgreSQL`/`SQLite`) + Redis Cache-Aside (`0.123 ms` warm hit vs `3.628 ms` uncached DB) + sliding-window rate limits with graceful fallback.
3. **Mode C (Offline ML Evaluation & Calibration):** Disjoint merchant-grouped corpus, Scikit-learn calibration (`CalibratedClassifierCV`), PyTorch -> ONNX Runtime comparison, PSI/KS drift monitoring, Top-K cosine RAG + deterministic math routing, and LangGraph human-in-the-loop workflow.

## Key Engineering Lessons
- Integer minor-unit / `Decimal` math prevents silent IEEE-754 cent drift.
- Profiling algorithms against naive baselines uncovers real defects (catching both an `O(C^2)` inner centroid `.reduce()` in spatial line grouping and regex `\b` boundary edge cases on bank POS descriptions like `TST*`).
- Separating deterministic arithmetic from generative Q&A/LangGraph routing guarantees zero hallucinated financial numbers.
