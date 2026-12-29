# CHANGELOG.md

All notable changes to **ProofLens AI** will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/) and [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

### Application Foundation
- **Added** React 18 + strict TypeScript + Vite + Tailwind CSS frontend shell with accessible navigation, Light/Dark theme persistence, and Vitest test suite.
- **Added** FastAPI modular monolith backend with `/api/v1/health/live`, `/api/v1/health/ready`, canonical `ErrorResponse` handlers, `Content-Length` size guard (`413`), and allowlist-redacted JSON logging.
- **Added** GitHub Actions CI workflow, Dockerfiles & Compose configuration, `.env.example` templates, and MIT `LICENSE`.

### Architecture, Data, Security & UI/UX Design
- **Added** UI/UX design system (`DESIGN_SYSTEM.md`), responsive wireframes (`WIREFRAMES.md`), accessibility/state matrix (`UI_STATES_AND_A11Y.md`), and interactive synthetic HTML prototype.
- **Added** PostgreSQL ER diagram, normalized schema (`BIGINT` minor units + `NUMERIC`), composite/partial indexes, query optimization plan, retention rules, Redis design (`REDIS_DESIGN.md`), and 12-surface STRIDE Threat Model.
- **Added** software architecture suite (`ARCHITECTURE.md`, `MODULE_BOUNDARIES.md`, `API_CONTRACTS.md`, `ERROR_HANDLING.md`, `REPOSITORY_STRUCTURE.md`, `TECH_STACK_COMPARISON.md`) and 10 Architecture Decision Records (`ADR-001`..`ADR-010`).
- **Added** system design suite (`HLD.md`, `LLD.md`, `DATA_FLOW.md`, `CAPACITY_PLANNING.md` for `10`–`100,000` DAU, `SCALABILITY.md`, `FAILURE_HANDLING.md`).
- **Added** product planning suite (`PRD`, competitor analysis, user stories, MVP scope, risk register, free-tier cost analysis, and test strategy).
