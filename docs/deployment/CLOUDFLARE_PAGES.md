# Static Deployment Guide — Cloudflare Pages (Free Tier)

ProofLens AI's core public browser mode (**Mode A**) compiles to static HTML/JS/CSS/Web Worker bundles with zero required backend server, database, or paid API keys.

## Verified Hosting Choice
- **Provider:** Cloudflare Pages (verified 2026-12-29)
- **Free Tier Limits:** Unlimited static bandwidth, unlimited requests, commercial use permitted, no credit card required, 500 builds/month on the free plan.
- **Offline & Worker Notes:** Tesseract.js OCR workers and PDF.js page rasterization execute inside the user's browser. No document bytes leave the browser during default Mode A usage.

## Build Settings
- **Framework preset:** Vite
- **Root directory:** `frontend`
- **Build command:** `npm ci && npm run build`
- **Build output directory:** `frontend/dist`
- **Node version:** `20` or `22` / `24`

## Pre-Publish Verification Checklist
1. `cd frontend && npm run lint && npm run typecheck && npx vitest run && npm run build`
2. `npm audit --omit=dev` reports `0` production vulnerabilities.
3. Verify offline preview (`npx vite preview --port 4173`) serves `200 OK` on `/` and `/scan`.
4. Confirm explicit repository/domain authorization before publishing externally.
