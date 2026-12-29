# ROADMAP.md — ProofLens AI

Complete 30-phase engineering, ML research, and career-readiness roadmap. Each phase requires explicit verification, documentation updates, a technical phase report, a personal learning guide, and user approval (`APPROVE PHASE X — CONTINUE`) before advancing.

---

## Timeline Overview (Realistic Solo Part-Time / Full-Focus Estimates)

| Stage | Phases | Est. Effort | Primary Outcome |
| :--- | :--- | :--- | :--- |
| **Stage 1: Planning & Design** | Phases 0–4 | 2–3 weeks | Requirements, HLD/LLD, Architecture + ADRs, DB/Redis/Security design, interactive synthetic UI prototype |
| **Stage 2: Core Browser MVP (Mode A)** | Phases 5–10 | 4–6 weeks | Monorepo foundation, upload/crop/rotate UI, Web Worker OCR/CV, structured parser, exact verification engine, safe export, static public MVP |
| **Stage 3: Reconciliation & Full-Stack (Mode B)** | Phases 11–15 | 4–5 weeks | Advanced DSA reconciliation, FastAPI backend, PostgreSQL schema/migrations, Redis caching/rate limits/benchmarks, anonymous feedback |
| **Stage 4: ML, DL, GenAI & MLOps (Mode C)** | Phases 16–22 | 5–7 weeks | Synthetic dataset generator, calibrated field reliability ML, CNN/ONNX browser inference, benchmark runner, RAG/VLM Q&A, LangGraph agent, MLOps drift/versioning |
| **Stage 5: Hardening, Launch & Career** | Phases 23–29 | 3–4 weeks | Security review, DSA/bundle/query optimization, CI/CD + free deploy, full QA audit, public release, portfolio case study, 300+ question interview guide |

*Total estimated effort: ~18–25 weeks of disciplined verification-driven engineering (adjusts naturally based on study depth per learning guide).*

---

## Phase-by-Phase Checklist

| Phase | Title | Status | Key Deliverable |
| :--- | :--- | :--- | :--- |
| **0** | Repository Audit and Project Planning | **Complete** | Governance, PRD, competitor & cost analysis, risk register, Phase 0 report & guide |
| **1** | System Design | **Complete** | `HLD.md`, `LLD.md`, capacity planning (10–100k DAU), 11 Mermaid diagrams |
| **2** | Software Architecture | **Complete** | Module boundaries, API/error contracts, repository layout, 10 ADRs |
| **3** | Database, Redis and Security Design | **Complete** | ER diagram, PostgreSQL schema, Redis keys/TTLs, Threat Model, Privacy Architecture |
| **4** | UI/UX Design and Prototype | **Complete** | Design system tokens, responsive wireframes, interactive synthetic prototype |
| **5** | Development Environment and Foundation | **Complete (Pending Approval)** | Vite+React+TS, FastAPI+uv, lint/typecheck/tests, CI baseline, health check |
| **6** | Frontend and Document Upload | Pending | Drag-drop, camera, validation, preview, rotate/crop, multi-file queue |
| **7** | OCR and Computer Vision | Pending | Web Worker Tesseract.js, PDF.js, grayscale/threshold/denoise, quality score |
| **8** | Structured Information Extraction | Pending | Normalized schema, field/line-item extraction, bbox highlighting, undo/redo |
| **9** | Verification Engine | Pending | Exact decimal/minor-unit math, tax/discount/refund checks, discrepancy explanations |
| **10** | Export and First Public MVP | Pending | Formula-safe CSV/XLSX/JSON export, opt-in IndexedDB history, wipe button, Mode A build |
| **11** | Transaction Reconciliation and Advanced DSA | Pending | CSV column map, reference vs indexed/heap/bipartite matching, interactive DSA lab |
| **12** | FastAPI Backend | Pending | Versioned REST API, OpenAPI, Pydantic validation, pagination, optional upload |
| **13** | PostgreSQL and Database Engineering | Pending | SQLAlchemy models, Alembic migrations, indexes, `EXPLAIN ANALYZE` benchmarks |
| **14** | Redis, Caching and Background Jobs | Pending | Cache-aside, rate limits, job state, graceful degradation, cold/warm/down benchmark |
| **15** | User Feedback and Product Analytics | Pending | Anonymous ratings/categories, privacy-safe aggregate metrics, zero-doc-content rule |
| **16** | Data Science and Dataset Development | Pending | Synthetic receipt/invoice generator, EDA notebooks, leakage-free splits |
| **17** | Machine Learning | Pending | Field reliability classifier, cross-validation, Platt/isotonic calibration, model card |
| **18** | Deep Learning and Computer Vision Models | Pending | Lightweight PyTorch doc/quality CNN, ONNX export, browser inference latency check |
| **19** | AI Benchmarking and Model Evaluation | Pending | Reproducible benchmark runner, ablation studies, public `/benchmarks` dashboard |
| **20** | Generative AI, RAG and Vision-Language Models | Pending | Optional evidence-cited doc Q&A, VLM extraction comparison, hallucination metrics |
| **21** | Agentic AI and LangGraph | Pending | Typed stateful workflow, deterministic verification nodes, HITL approval & fallbacks |
| **22** | MLOps and Model Monitoring | Pending | Dataset/model/config versioning, regression gates, drift detection, rollback plan |
| **23** | Security, Privacy and Reliability Review | Pending | Defensive threat-model audit, log redaction, dependency scan, deletion check |
| **24** | Performance and DSA Optimization | Pending | Full profiling, reference-vs-optimized runtime/memory comparison table |
| **25** | DevOps, CI/CD and Free Deployment | Pending | Production Dockerfiles, Compose, GitHub Actions, Cloudflare Pages deployment |
| **26** | Complete Product and Feature Audit | Pending | Full requirements traceability matrix, browser/a11y/offline/e2e QA audit |
| **27** | GitHub, Public Release and User Feedback | Pending | Screenshots, templates, release tags, launch drafts (no auto-publish) |
| **28** | Final Research and Portfolio Preparation | Pending | Case studies, tailored role descriptions, verified resume bullets, demo script |
| **29** | Complete Interview Preparation | Pending | 300+ project-grounded technical Q&A + 6 mock interview tracks |
