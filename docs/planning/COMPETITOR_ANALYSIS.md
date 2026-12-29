# COMPETITOR_ANALYSIS.md — Market & Open-Source Landscape

*Research verified via web search on 2026-12-29.*

---

## 1. Competitor Categories

### Category A: Commercial Expense & Accounting SaaS
- **Expensify / Dext (formerly Receipt Bank) / Zoho Expense / FreshBooks**
  - *Strengths:* Mature mobile capture, direct QuickBooks/Xero/SAP integrations, corporate card feeds.
  - *Weaknesses / Gaps:* Paid monthly subscriptions per user, mandatory account creation, documents uploaded to vendor cloud servers, opaque black-box extraction confidence, no public reproducible accuracy benchmarks.

### Category B: Commercial OCR & IDP APIs
- **Veryfi / Tabscanner / Mindee / Rossum / Nanonets / ABBYY Vantage**
  - *Strengths:* High accuracy on messy receipts, line-item and PO matching, developer SDKs.
  - *Weaknesses / Gaps:* Per-document API fees scale rapidly, third-party data transfer concerns for sensitive financial records, closed-source model behavior.

### Category C: Open-Source Self-Hosted Apps
- **Receipt Wrangler**
  - *Strengths:* Dedicated open-source self-hosted receipt scanner and expense tracker with OCR parsing.
  - *Weaknesses / Gaps:* Requires running and maintaining a self-hosted server stack; does not run zero-install client-side in a browser with zero backend; lacks calibrated ML confidence scoring, interactive DSA reconciliation visualization, and public research benchmark suite.

### Category D: Open-Source OCR Building Blocks
- **Tesseract / EasyOCR / PaddleOCR / docTR / invoice2data**
  - *Strengths:* Free, local, extensible OCR/layout engines.
  - *Weaknesses / Gaps:* Developer libraries rather than end-user verification products; raw text output without monetary arithmetic checks, bounding-box UI traceability, formula-safe exports, or transaction reconciliation.

---

## 2. ProofLens AI Differentiation Matrix

| Capability | Commercial SaaS (Expensify/Dext) | Commercial APIs (Veryfi/Mindee) | Open-Source Apps (Receipt Wrangler) | Raw OCR Libs (Tesseract/PaddleOCR) | **ProofLens AI (Planned)** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **$0/month Browser-Only Mode (No Server Needed)** | No | No | No (self-hosted server) | Library only | **Yes (Mode A)** |
| **Zero Mandatory Login** | No | API key required | Account required | N/A | **Yes** |
| **100% Client-Side Privacy by Default** | No | No | Self-hosted | Yes (DIY) | **Yes** |
| **Exact Monetary Verification & Explainable Warnings** | Limited | Partial | Limited | No | **Yes (Core)** |
| **Click-to-Highlight Source Coordinates** | Rare | API coords only | Limited | Raw bboxes only | **Yes** |
| **Calibrated Confidence (Brier/ECE) & Uncertainty UI** | Opaque | Raw score | No | Raw char conf | **Yes (ML Research)** |
| **Bank CSV Reconciliation + Ambiguity Detection** | Yes (paid) | Partial | No | No | **Yes** |
| **Public Reproducible Benchmark & Failure Dashboard** | No | Marketing claims | No | Academic papers | **Yes (Live & Open)** |

---

## 3. Strategic Positioning

ProofLens AI is **not** competing to replace enterprise ERP integrations (SAP Concur/NetSuite). Instead, it owns the underserved intersection of:
1. **Zero-cost, zero-upload privacy** for individuals and small teams.
2. **Deterministic verification + calibrated uncertainty** ("trust every number, verify every warning").
3. **Open, reproducible AI evaluation** (showing actual failure cases, calibration curves, and latency trade-offs honestly).
