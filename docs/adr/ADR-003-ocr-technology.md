# ADR-003: OCR & Document Rendering Technology (Tesseract.js + PDF.js in Web Workers)

- **Status:** Accepted (2026-12-29)
- **Context:** Core scanning must extract text and word bounding boxes from receipt images and PDFs locally in the browser with `$0` API cost and offline capability.
- **Decision:** Use **Tesseract.js (WASM)** and **PDF.js** executed inside bounded **Web Workers (`<= 2` concurrent)**, paired with Canvas preprocessing (grayscale, Otsu/adaptive thresholding, Laplacian blur scoring). Use Python OCR engines (`Tesseract`, `PaddleOCR`/`EasyOCR`) only in Mode C benchmarks / optional Mode B.
- **Alternatives Considered:** Commercial OCR APIs (Veryfi/Textract — costs money, leaks private docs), running Tesseract.js on main UI thread (freezes browser UI).
- **Consequences:** Complete zero-upload privacy and `$0` compute scaling; first-time user downloads `~4–15 MB` of cached WASM/language data, and messy crumpled thermal receipts need image quality warnings + manual editing UX.
