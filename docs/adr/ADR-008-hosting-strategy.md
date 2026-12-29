# ADR-008: Free Hosting & Deployment Topology ($0/Month Baseline)

- **Status:** Accepted (2026-12-29)
- **Context:** Public availability must cost `$0/month`, allow open/commercial product usage without credit-card lock-in, and stay online even if optional backend free tiers sleep.
- **Decision:** Host Mode A SPA and pre-built `benchmarks.json` on **Cloudflare Pages** (unlimited static bandwidth/requests, commercial use permitted, zero cold starts). Keep Mode B completely optional (local Docker Compose, Cloudflare Workers+D1 for lightweight feedback, or Hugging Face Spaces / Neon / Upstash for demos).
- **Alternatives Considered:** Vercel Hobby (prohibits commercial use), GitHub Pages as primary host (`100 GB/mo` soft limit & commercial restrictions), Render-coupled architecture (15-min web sleep + 30-day DB expiry).
- **Consequences:** Public application survives `100k` DAU traffic spikes at `$0/month` static cost; dynamic server features stay gracefully optional.
