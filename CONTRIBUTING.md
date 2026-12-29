# Contributing to ProofLens AI

Thank you for your interest in contributing to **ProofLens AI**!

## Development Method

ProofLens AI follows **phase-by-phase, verification-driven development**. Please read [README.md](README.md), [ROADMAP.md](ROADMAP.md), and [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) before proposing changes.

### Core Contribution Principles

1. **Respect Phase Gates:** Do not introduce code or dependencies belonging to unapproved future phases.
2. **No Fabricated Results:** Any reported benchmark, accuracy number, or test count must come from reproducible commands in this repository.
3. **Privacy-First:** Never commit personal receipts, invoices, bank statements, API keys, or `.env` secrets. All test fixtures must be synthetic or explicitly licensed public datasets.
4. **Strict Typing & Formatting:** TypeScript strict mode (`frontend/`) and typed Python with `ruff` + `mypy`/`pyright` (`backend/`, `ml/`) will be enforced starting in Phase 5.
5. **Tests Required:** Every bug fix needs a regression test; every feature needs unit/integration coverage targeting >=85% on core business logic.
6. **Conventional Commits:** Use `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `perf:`, `ci:`, `chore:`.

## Current Phase Status (Phase 0)

No application code exists yet. Contributions in Phase 0–4 focus on planning, system design, architecture decisions, database/security design, and UI/UX prototyping.
