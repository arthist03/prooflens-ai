# ProofLens AI — Verified Resume Bullets & Role Positioning

All bullets below reference strictly verified features, benchmarks, and test suites observed in this repository.

## AI / ML Engineer
- Architected **ProofLens AI**, a privacy-first AI Expense Auditor combining browser Web Worker OCR (`Tesseract.js`, `PDF.js`), integral-image CV preprocessing (`O(W*H)`, `2.12 ms` at `640x480` vs `389.8 ms` naive), exact integer minor-unit audit checks, and 1-to-1 bipartite bank reconciliation.
- Built a merchant-disjoint document reliability & calibration pipeline comparing Raw OCR, Scikit-learn `CalibratedClassifierCV` (Platt scaling), and a PyTorch CNN exported to `ONNX Runtime` (`tiny_quality_cnn.onnx`), tracked with Brier Score, ECE, selective accuracy, and PSI/KS drift checks.
- Implemented Top-K cosine RAG Q&A and a typed `LangGraph` human-in-the-loop verification workflow isolating untrusted OCR text from deterministic arithmetic evaluation.

## Software / AI Backend Engineer
- Engineered a FastAPI modular monolith (`/api/v1/audit/verify`, `/feedback`, `/benchmarks`, `/models`) with SQLAlchemy 2.0 async repositories, Alembic schema migrations, PostgreSQL/SQLite `Numeric` metrics, and Redis Cache-Aside + `INCR/EXPIRE` rate limiting (`0.123 ms` warm hit vs `3.628 ms` uncached DB, graceful offline degradation).
- Implemented formula-injection-safe CSV/JSON exports and a zero-dependency Stored-PKZIP OOXML `.xlsx` generator validated against CRC-32 and XML parsers (`0` npm prod vulnerabilities, `65` frontend tests + `9` backend tests + ML pytest suite passing).

## Founding / Full-Stack Engineer
- Designed a `$0/month` browser-first architecture pairing `React 18 + strict TypeScript + Web Workers` with opt-in IndexedDB history, one-click data wipe, 1-to-1 Hungarian statement reconciliation (`10,000` pairs in `108.24 ms`), and an interactive multi-route Guided Tour.
