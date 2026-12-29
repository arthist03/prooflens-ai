# DATA_FLOW.md — Security Trust Boundaries & Export Sanitization

> **Phase 3 Security Deliverable** — How untrusted bytes flow safely through browser validation, CSP, APIs, and spreadsheet exports.

---

## 1. Trust Boundary Diagram

```mermaid
flowchart LR
    UntrustedFile["Untrusted File (PNG/JPEG/WebP/PDF/CSV)"] -->|"1. Magic-byte + Size + Pixel Cap"| SafeDecode["Sandbox Decode (Web Worker / Canvas)"]
    SafeDecode -->|"2. Untrusted OCR / CSV Text"| ReactUI["React Plain-Text Rendering (Auto-Escaped)"]
    SafeDecode -->|"3. Exact Minor-Unit Parser"| Verifier["Pure Domain Verifier"]
    Verifier -->|"4. Formula-Prefix Neutralizer (= + - @ tab CR)"| Export["Safe CSV / XLSX / JSON Download"]
    ReactUI -.->|"5. Explicit Opt-In Only (Allowlisted Schema)"| ModeB["Mode B API (CSP + CORS + Rate Limit + Redacted Logs)"]
```

---

## 2. HTTP Security Headers & Browser Hardening (Mode A & Mode B)

- **Content Security Policy (CSP):**
  - `default-src 'self'`
  - `script-src 'self' 'wasm-unsafe-eval'` *(scoped strictly to allow local Tesseract.js / ONNX WASM without arbitrary remote scripts)*
  - `connect-src 'self' <configured_mode_b_origin>` *(ensures zero unauthorized third-party exfiltration endpoints)*
  - `object-src 'none'; frame-ancestors 'none'; base-uri 'self'`
- **Transport & Framing Headers:** `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (camera only on explicit user click).
- **CORS (Mode B):** Explicit origin allowlist from settings (never `allow_origins=["*"]` combined with `allow_credentials=True`).

---

## 3. Spreadsheet Formula Injection Neutralization (CSV & Excel)

When exporting `merchant_name`, `line_item.description`, or `notes` to `.csv` or `.xlsx`:
- **Rule:** If trimmed/raw string starts with `=`, `+`, `-`, `@`, `\t` (`0x09`), or `\r` (`0x0D`), prepend a leading single quote `'` (e.g., `'=SUM(A1:A2)`) and write Excel cells explicitly as **string type** (`t: 's'`), never formula type!
- **Numeric Cells:** Write verified amounts using numeric types/formatted decimal strings strictly from validated `MoneyAmount` integers—never from raw unvalidated OCR text.
