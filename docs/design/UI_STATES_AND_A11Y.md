# UI_STATES_AND_A11Y.md — Mandatory UI States & WCAG 2.2 AA Matrix

> **Phase 4 UI/UX Deliverable** — Every screen must implement complete state handling and keyboard/screen-reader accessibility.

---

## 1. Eleven Mandatory UI States

| # | State | Visual & Functional Behavior |
| :---: | :--- | :--- |
| 1 | **Initial** | Immediate dropzone + "Try sample documents" + privacy summary; no empty spinner |
| 2 | **Empty** | Composed getting-started state on Scanner/Reconcile ("No receipts loaded yet. Load a sample receipt or upload PNG, JPEG, WebP, or PDF.") |
| 3 | **Loading** | Layout-shaped skeleton placeholders (preview rectangle + field rows) instead of generic centered spinners |
| 4 | **Processing** | Linear progress bar + current stage (`Preprocessing -> OCR -> Verifying`) + active **Cancel** button |
| 5 | **Partial Success** | Batch shows `2 of 3` verified and `1` unreadable/warning without discarding the successful `2` |
| 6 | **Success** | Verified banner (`Subtotal + Tax - Discount = Total`) + active export buttons (`CSV`, `Excel`, `JSON`) |
| 7 | **Error** | Inline alert (`role="alert"`) stating exact failure cause and next action (`Retry`, `Crop`, or `Edit manually`) |
| 8 | **Offline** | Non-blocking badge ("Offline mode active. Scanning, verification, and export continue locally.") |
| 9 | **Unsupported File** | Specific inline rejection ("`archive.zip` is not supported. Use PNG, JPEG, WebP, or PDF up to 10 MB.") |
| 10 | **Retry** | Explicit "Retry scan" / "Re-run verification" button preserving user edits where possible |
| 11 | **Cancellation** | Immediate worker abort feedback ("Scan cancelled. Your file remains loaded if you want to retry.") |

---

## 2. WCAG 2.2 AA Accessibility & Responsive Checklist

- **Skip Link:** `<a href="#main-content" class="skip-link">Skip to main content</a>` visible on keyboard focus.
- **Landmarks & Headings:** `<header>`, `<nav aria-label="Primary">`, `<main id="main-content">`, `<footer>`, single `<h1>` per active view.
- **Focus Visibility:** `2px solid` high-contrast focus ring (`outline-offset: 2px`) on every button, input, tab, and clickable bounding box.
- **Keyboard Operation:**
  - `Tab` / `Shift+Tab` reaches every upload trigger, preview control, extracted field, match confirmation, and theme toggle.
  - `Enter` / `Space` selects an extracted field and scrolls/highlights its source box on the document preview.
  - `Escape` closes mobile menu drawers or dialogs and returns focus cleanly.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` eliminates slide/translate transitions.
- **Viewport Verification Targets:** `320px`, `375px`, `430px`, `768px`, `1024px`, `1440px`, `1920px` with **zero horizontal overflow**.
