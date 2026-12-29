# PRIVACY_ARCHITECTURE.md — Privacy-by-Design Controls

> **Phase 3 Security & Privacy Deliverable** — Verifiable privacy guarantees across Mode A, Mode B, and Mode C.

---

## 1. Core Privacy Principles

1. **Zero-Upload Default (Mode A):** Processing a receipt, invoice, PDF, or bank CSV in ProofLens AI **never transmits document bytes over the network**. Everything executes locally in browser RAM and Web Workers.
2. **Explicit Consent for Any Persistence:**
   - Local browser history (`IndexedDB`) is **OFF by default** and requires an explicit toggle.
   - Server persistence (`Mode B`) is **disabled** in the public free app and requires explicit self-hosted/opt-in configuration.
   - Optional AI/LLM Q&A (Phase 20+) is **OFF by default** and clearly warns before sending any text to an external provider.
3. **One-Click Deletion:** Users can clear all locally stored scans, preferences, and cached previews instantaneously via **"Clear All Local Data"**.
4. **No Raw Document Training:** ProofLens AI never silently collects user receipts or CSVs to train ML models. Any future active-learning contribution flow (post-MVP) must require explicit opt-in and redaction.
5. **Anonymous Feedback Isolation:** `/feedback` collects only `rating` (`1–5`), `category`, `optional_comment`, and `app_version`—no mandatory email, no document IDs, no raw OCR text.

---

## 2. Anonymous Feedback Payload Contract

```json
{
  "rating": 5,
  "category": "ocr_accuracy",
  "comment": "Rotation button helped scan a tilted café receipt.",
  "app_version": "0.1.0"
}
```
*Rejected automatically if unexpected fields (`email`, `ocr_text`, `merchant`, `total`) are present (`extra="forbid"`).*
