# MASTER_PLAN.md — ProofLens AI Master Execution Plan

## 1. Mission & Dual Objectives

**ProofLens AI** (*"Trust every number."*) is an open-source, privacy-first **AI Expense Auditor** that helps people and businesses find where they may be losing money—through arithmetic verification, duplicate bill detection, overcharge/tax checks, and transaction reconciliation.

This project fulfills two equally important objectives:
1. **Real Public Product:** A free, privacy-preserving web application usable worldwide by freelancers, students, bookkeepers, and small businesses—with a transparent public AI evaluation benchmark dashboard.
2. **Engineering & Research Mastery:** Deep, first-principles mastery across Python, TypeScript, DSA, OOP, System Design, Backend Engineering, PostgreSQL, Redis, Computer Vision, Machine Learning, Deep Learning, Generative AI/RAG/LangGraph, MLOps, Security, and Technical Interview communication.

---

## 2. Three-Mode Architecture Strategy

| Mode | Purpose | Runtime | Cost | Availability Dependency |
| :--- | :--- | :--- | :--- | :--- |
| **Mode A: Public Browser App** | Primary user product (upload, OCR, extract, verify, reconcile, export, local opt-in history) | React + TS + Web Workers + Tesseract.js + PDF.js + IndexedDB | **$0/month** | Static CDN only (works offline after load; zero backend required) |
| **Mode B: Full-Stack & Self-Hosted** | Optional server inference, PostgreSQL persistence, Redis caching/rate limiting, anonymous feedback, evaluation APIs | FastAPI + PostgreSQL + Redis + Docker Compose | $0/month dev / optional free tiers | Mode A continues working even when Mode B is offline |
| **Mode C: Research & Benchmarking** | Synthetic dataset generation, OCR preprocessing studies, ML confidence calibration, PyTorch/ONNX training, ablation & error analysis | Python + Pandas + Scikit-learn + PyTorch + Jupyter | $0/month local compute | Offline reproducible scripts & versioned artifacts |

---

## 3. Non-Negotiable Engineering Rules

1. **Strict Development Order:** Audit -> Product Plan -> System Design -> Software Architecture -> DB/Redis/Security Design -> UI/UX Prototype -> Implementation -> Testing -> Optimization -> Deployment -> Research -> Release.
2. **One Phase at a Time:** Stop after every phase and wait for `APPROVE PHASE X — CONTINUE`.
3. **Truthfulness:** Never fabricate accuracy metrics, test results, user counts, or screenshots. Never claim legal/tax/fraud certification.
4. **Free-First Infrastructure:** Core Mode A must never require paid APIs or credit-card-gated hosting.
5. **Security & Privacy First:** Local-first document processing, no sensitive data in Redis or logs, formula-safe exports, untrusted OCR isolation.
6. **Exact Money Math:** Use `Decimal` or integer minor units everywhere financial amounts are calculated.

---

## 4. Thirty-Phase Execution Map

- **Phase 0:** Repository Audit & Project Planning *(Current)*
- **Phase 1:** System Design (HLD, LLD, capacity 10–100k DAU, 11 Mermaid diagrams)
- **Phase 2:** Software Architecture (module boundaries, API/error contracts, 10 ADRs)
- **Phase 3:** Database, Redis & Security Design (ER, schema, indexes, Redis keys/TTLs, threat model)
- **Phase 4:** UI/UX Design & Synthetic Prototype (tokens, responsive layouts, accessibility)
- **Phases 5–10:** Mode A Core MVP (Foundation -> Upload/Crop -> Web Worker OCR/CV -> Structured Extraction -> Verification Engine -> Safe Export & Static MVP)
- **Phase 11:** Transaction Reconciliation & Advanced DSA
- **Phases 12–15:** Mode B Full-Stack (FastAPI -> PostgreSQL -> Redis -> Privacy-Preserving Feedback)
- **Phases 16–22:** Mode C ML/DL/GenAI/MLOps (Datasets -> Calibrated ML -> PyTorch/ONNX -> Benchmark Runner -> RAG/VLM -> LangGraph Agent -> MLOps Drift)
- **Phases 23–29:** Hardening, Optimization, CI/CD, QA Audit, Public Release, Portfolio & Interview Preparation
