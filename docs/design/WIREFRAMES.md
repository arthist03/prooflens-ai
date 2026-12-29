# WIREFRAMES.md — Responsive Page Layouts (320px – 1920px)

> **Phase 4 UI/UX Deliverable** — Structural layout specifications for all primary routes across desktop and mobile viewports.

---

## 1. Navigation Shell

```text
Desktop (>= 768px):
+------------------------------------------------------------------------------+
| [ProofLens AI]   Scan   Reconcile   Benchmarks   Docs   Feedback   GitHub [T]|
+------------------------------------------------------------------------------+

Mobile (320px - 767px):
+---------------------------------------+
| [ProofLens AI]            [Theme] [=] |
+---------------------------------------+
| (Menu opens full-height accessible drawer with 44px+ touch targets)           |
```

---

## 2. Home / Immediate Upload View (`/`)

- **Above the Fold:**
  - Headline (`max-width: 680px`): **"Trust every number."**
  - Supporting copy: *"Extract, verify and reconcile receipts and invoices. Free, private and open source."*
  - **Immediate Dropzone:** Visible immediately without scrolling, offering **"Upload documents"** (primary) and **"Try sample documents"** (secondary).
  - **Local Processing Notice:** Concise 1-line privacy reassurance (*"Files stay in your browser by default. Nothing is uploaded to a server."*).

---

## 3. Scanner View (`/scan`)

### Desktop (`>= 1024px` — Split Pane)
```text
+-----------------------------------+------------------------------------------+
| LEFT: Document Preview            | RIGHT: Extracted Fields & Verification   |
| - Page/Batch switcher             | - Verification banner (Verified/Warning) |
| - Rotate 90deg / Crop / Zoom      | - Merchant, Date, Invoice #, Currency    |
| - Image canvas with clickable     | - Line Items table (tabular-nums)        |
|   bounding-box overlay highlights | - Subtotal / Discount / Tax / Total      |
|   matching selected right field   | - Undo / Redo + Export (CSV / XLSX / JSON|
+-----------------------------------+------------------------------------------+
```

### Mobile (`320px` – `1023px` — Stacked)
- Compact horizontal step switcher (`Preview` | `Fields & Math`) + stacked preview above fields, `44px` minimum touch targets, zero horizontal overflow, and sticky bottom primary export action.

---

## 4. Reconciliation View (`/reconcile`)

```text
+------------------------------------------------------------------------------+
| Step 1: Import Bank CSV  |  Step 2: Map Columns (Date, Amount, Merchant)     |
+------------------------------------------------------------------------------+
| Summary Pills: [Matched: 3] [Ambiguous: 1] [Unmatched: 2] [Duplicate Alert]  |
+------------------------------------------------------------------------------+
| Match Row (Expandable Explanation):                                          |
|   Receipt: MetroMart #401 ($42.80, 2026-11-04)                               |
|   Bank TX: METROMART POS 0401 (-$42.80, 2026-11-05)  [Score: 0.94] [Confirm] |
|   Explanation: Exact minor-unit amount ($42.80), +1 day settlement offset,   |
|                normalized token overlap "metromart".                         |
+------------------------------------------------------------------------------+
```

---

## 5. Benchmarks (`/benchmarks`) & Feedback (`/feedback`)

- **Benchmarks:** Methodology header + dataset details + model comparison table (Latency P50/P95, Field F1, ECE calibration, Incorrect Acceptance Rate) + explicit **Failure Cases & Limitations** section. *(In Phase 4 prototype, every number carries a clear `SYNTHETIC PROTOTYPE` tag.)*
- **Feedback:** Clean single-column form: 1–5 rating buttons, error category selector, optional comment (`<= 1000` chars), zero email field, explicit privacy notice, inline submission status.
