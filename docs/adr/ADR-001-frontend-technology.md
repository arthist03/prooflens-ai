# ADR-001: Frontend Technology (React + TypeScript + Vite + Tailwind CSS)

- **Status:** Accepted (2026-12-29)
- **Context:** Mode A must compile to static assets served on Cloudflare Pages at `$0/month`, run Web Workers + Canvas + IndexedDB reliably, enforce strict type safety for financial models, and stay accessible and fast.
- **Decision:** Use **React + TypeScript (strict mode) + Vite + Tailwind CSS + Lucide Icons + Zod**.
- **Alternatives Considered:** Next.js (encourages SSR/Edge Node coupling, unneeded for Mode A static SPA), SvelteKit/Vue (smaller hiring/library ecosystem for Canvas/PDF.js/Tesseract.js examples).
- **Consequences:** Zero server-rendering bills, fast HMR, clean Web Worker ESM bundling; requires discipline to keep domain math outside React components (`frontend/src/domain/`).
