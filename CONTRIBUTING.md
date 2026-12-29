# Contributing to ProofLens AI

Thank you for your interest in contributing to **ProofLens AI**!

## Engineering Standards

Please review [README.md](README.md), [ROADMAP.md](ROADMAP.md), and [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) before proposing changes.

### Core Guidelines

1. **Scope Alignment:** Keep pull requests focused on a single documented milestone or bug fix.
2. **No Fabricated Results:** Any reported benchmark, accuracy number, or test metric must come from reproducible commands in this repository.
3. **Privacy-First:** Never commit personal receipts, invoices, bank statements, API keys, or `.env` secrets. All test fixtures must be synthetic or permissively licensed public datasets.
4. **Strict Typing & Formatting:** TypeScript strict mode (`frontend/`) and typed Python with `ruff` + `mypy` (`backend/`, `ml/`) are enforced in CI.
5. **Tests Required:** Every bug fix requires a regression test; core business logic targets >= 85% meaningful coverage.
6. **Conventional Commits:** Use `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `perf:`, `ci:`, `chore:`.
