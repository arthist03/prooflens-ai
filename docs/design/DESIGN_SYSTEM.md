# DESIGN_SYSTEM.md — ProofLens AI Visual & Interaction System

> **Phase 4 UI/UX Deliverable** — Design tokens and component rules governing the interactive prototype and future Phase 5+ production frontend.

---

## 1. Design Principles

- **Calm Financial Utility:** Minimal interface, generous whitespace, predictable navigation, zero decorative charts, zero cards-inside-cards clutter, and zero forced registration before the first scan.
- **Flat Surfaces Only:** No background linear/radial/mesh gradients or heavy glassmorphism. Borders use all four sides (`1px solid`) or none.
- **Explicit Synthetic Labeling:** All Phase 4 prototype metrics and documents carry visible `SYNTHETIC PROTOTYPE DATA` badges so demo numbers are never mistaken for live benchmarks.

---

## 2. Color System (WCAG 2.2 AA Verified Contrast)

### Light Theme
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | Page background |
| `--bg-surface` | `#FFFFFF` | Cards, panels, inputs |
| `--text-primary` | `#0F172A` | Primary headings & body (`>= 15:1` on white) |
| `--text-secondary` | `#475569` | Helper text, labels (`>= 7:1` on white) |
| `--action-primary` | `#2563EB` | Primary CTA buttons & active focus rings |
| `--status-success` | `#15803D` | Verified arithmetic / matched status |
| `--status-warning` | `#B45309` | Uncertain confidence / insufficient data / ambiguous match |
| `--status-error` | `#B91C1C` | Arithmetic discrepancy / validation error |
| `--border-default` | `#E2E8F0` | 4-sided structural borders & dividers |

### Dark Theme
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0B1120` | Page background |
| `--bg-surface` | `#111827` | Cards, panels, inputs |
| `--text-primary` | `#F8FAFC` | Primary headings & body (`>= 15:1` on `#111827`) |
| `--text-secondary` | `#CBD5E1` | Helper text, labels (`>= 10:1` on `#111827`) |
| `--action-primary` | `#60A5FA` | Interactive links, accents, focus rings (`#1D4ED8` / `#2563EB` fill for white-text buttons) |
| `--border-default` | `#1E293B` | Subtle dark-mode 4-sided borders |

*Note:* Color is **never** the sole indicator—every status badge pairs color with an icon and explicit text label (`Verified`, `Discrepancy`, `Insufficient data`, `Needs review`).

---

## 3. Typography (`Geist` + `Geist Mono`)

- **Primary UI Font:** `'Geist', system-ui, -apple-system, sans-serif` (locally hosted in Phase 5; clean sans fallback in standalone prototype).
- **Numeric / Code / Financial Amounts:** `'Geist Mono', ui-monospace, monospace` with `font-variant-numeric: tabular-nums;` so decimal points and columns align vertically.
- **Strict Rules:** No italics anywhere; weights capped at `400`, `500`, `600`, `700` (never `900`); no hyphens inside headings or prose; `text-wrap: balance` on headings, `text-wrap: pretty` on body copy.
- **Snapped Type Scale:**
  - `Heading 1`: `text-5xl` / `text-6xl` (`48px–60px`, Semibold `600`, max width `680px`)
  - `Heading 2`: `text-4xl` (`36px / 40px`, Semibold `600`)
  - `Heading 3`: `text-2xl` (`24px / 32px`, Semibold `600`)
  - `Title 3`: `text-base` (`16px / 24px`, Medium `500`)
  - `Body 3 / 6`: `text-base` (`16px / 24px`) / `text-sm` (`14px / 20px`) Regular `400`
  - `Button-md`: `text-base` (`16px / 24px`, Semibold `600`, padding `8px 12px`)
  - `Caption 4/5`: `text-xs` (`12px / 16px`, Medium/Regular)

---

## 4. Spacing, Nested Corner Radius & Motion

- **Spacing Scale (Strict Tokens Only):** `0`, `2px`, `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `40px`, `48px`, `64px`, `80px`, `96px`.
- **Nested Radius Formula:** `inner_radius = outer_radius - gap` when `gap < 32px` (e.g., `rounded-xl` `12px` card with `8px` gap -> `4px` inner element).
- **Motion Physics:** `cubic-bezier(0.22, 1, 0.36, 1)` (`duration-300` for hover/color, `duration-500` for layout), animating only `transform` and `opacity`, with `@media (prefers-reduced-motion: reduce)` disabling translation immediately.
- **Navigation:** Compact centered floating/sticky top bar (`Scan`, `Reconcile`, `Benchmarks`, `Documentation`, `GitHub`, `Theme switch`) with active route indicator and full-height mobile drawer on `< 768px`.
