# CAPACITY_PLANNING.md — Traffic, Storage, Compute & Cost Estimates

> **Phase 1 System Design Deliverable** — Transparent analytical estimates with explicitly labeled assumptions. **Note:** These are capacity planning projections, not measured production metrics.

---

## 1. Explicitly Labeled Baseline Assumptions

| Parameter | Assumed Value | Basis / Rationale |
| :--- | :--- | :--- |
| **Documents scanned per active user/day** | `3` docs/user/day | Freelancer/receipt batch average |
| **Average uploaded image/PDF size** | `1.5 MB` (browser-local only in Mode A) | Typical smartphone receipt photo or 1-page PDF |
| **Static SPA + WASM first-load transfer** | `4.0 MB` initial, `0.2 MB` repeat (browser cached) | React bundle (~300 KB gz) + PDF.js + Tesseract core/eng data (~3.5 MB cached) |
| **Cache-hit ratio for repeat visitors** | `70%` cached assets, `30%` cold static fetches/day | Standard browser HTTP cache behavior |
| **Browser OCR processing time (Mode A)** | `1.5s`–`4.0s` per receipt (client CPU) | Zero server CPU consumed |
| **Feedback submission rate** | `2%` of DAU (`0.02` writes/user/day) | Realistic anonymous feedback conversion |
| **Benchmark page views** | `25%` of DAU (`0.25` API/JSON reads/user/day) | Recruiter/researcher/user benchmark inspection |
| **Opt-in Mode B API usage (if enabled)** | `10%` of DAU (`0.3` backend calls/user/day) | 90%+ remain pure Mode A local |
| **Anonymous feedback row size** | `~500 bytes` (with indexes ~`1 KB`) | Rating + category + short comment + timestamp |
| **Peak-to-average traffic multiplier** | `3x` average RPS during peak hours | Standard diurnal web spike factor |

---

## 2. Capacity Projections: 10 to 100,000 Daily Active Users (DAU)

### 2.1 Traffic & Browser/CDN Load (Mode A)

| Scale (DAU) | Docs Processed/Day (Client CPU) | Cold Static Loads/Day (30%) | Static CDN Egress/Day (`4 MB` cold + `0.2 MB` warm) | Monthly CDN Egress | Mode B Benchmark Reads/Day | Mode B Feedback Writes/Day | Peak Mode B RPS (3x) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **10** | 30 | 3 | `13.4 MB` | `~0.4 GB` | ~3 | ~1 | `< 0.01` |
| **100** | 300 | 30 | `134 MB` | `~4.0 GB` | ~25 | ~2 | `< 0.01` |
| **1,000** | 3,000 | 300 | `1.34 GB` | `~40.2 GB` | ~250 | ~20 | `~0.01` |
| **10,000** | 30,000 | 3,000 | `13.4 GB` | `~402 GB` | ~2,500 | ~200 | `~0.10` |
| **100,000** | 300,000 | 30,000 | `134 GB` | `~4.02 TB` | ~25,000 | ~2,000 | `~1.00` |

### 2.2 Mode B Storage & Redis Command Projections (If Feedback + Benchmark API Active)

| Scale (DAU) | Annual Feedback DB Growth (`1 KB/row`) | Redis Commands/Day (`2` cmds/read + `2` cmds/write) | Monthly Redis Commands | Fits Free Tiers Verified 2026-12-29? |
| ---: | ---: | ---: | ---: | :--- |
| **10** | `< 0.4 MB/yr` | `~8` | `~240` | **Yes ($0/mo)** — Cloudflare Pages + Workers/D1 + Neon + Upstash |
| **100** | `~0.7 MB/yr` | `~54` | `~1,620` | **Yes ($0/mo)** |
| **1,000** | `~7.3 MB/yr` | `~540` | `~16,200` | **Yes ($0/mo)** — well inside Upstash `500k/mo` & D1 `100k writes/day` |
| **10,000** | `~73 MB/yr` | `~5,400` | `~162,000` | **Yes ($0/mo)** on Cloudflare Pages (unlimited bandwidth!) + Upstash (`32%` of 500k) + D1 (`0.2%` writes). *Note: 402 GB egress would exceed Vercel/GitHub Pages 100 GB limits!* |
| **100,000** | `~730 MB/yr` | `~54,000` | `~1,620,000` | **Mode A remains $0/mo** on Cloudflare Pages (unlimited static bandwidth); Mode B dynamic API stays within Cloudflare Workers (`27k/100k req/day`) & D1 (`2k/100k writes/day`), while Upstash free (`500k/mo`) would be exceeded -> disable Redis rate-limit/cache or upgrade/self-host. |

---

## 3. Cost Estimation Summary by Scale

| DAU Tier | Mode A Hosting (Cloudflare Pages) | Optional Mode B (Workers+D1 / Neon+Upstash) | Estimated Monthly Cost | Bottleneck to Watch First |
| ---: | :---: | :---: | :---: | :--- |
| **10 – 1,000** | `$0` | `$0` | **`$0/month`** | None (cold starts on Render/HF if used for Python demo) |
| **10,000** | `$0` | `$0` | **`$0/month`** | 500 builds/mo CI cap if deploying too often; Neon 100 CU-hrs/mo if uncached |
| **100,000** | `$0` (Static CDN) | `$0` (Workers/D1) or `~$10–$25` (if Python/Redis heavy) | **`$0` (Static/Edge) – `$25/mo` (Full Python Mode B)** | Upstash 500k cmds/mo limit (`1.62M` needed if every read hits Redis); serve benchmarks as static JSON from CDN to eliminate 90% of Mode B reads! |

---

## 4. Key Capacity Engineering Insight

Serving public `/benchmarks` results primarily as **pre-built static JSON on Cloudflare Pages CDN** (with Mode B API optional) eliminates ~90% of backend read traffic at 10k–100k DAU, keeping the public platform **100% free at $0/month** even under viral traffic spikes.
