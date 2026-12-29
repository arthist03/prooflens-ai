# ADR-010: Verification-Driven Testing Strategy

- **Status:** Accepted (2026-12-29)
- **Context:** Every phase must verify real behavior without fabricating test claims or writing shallow UI-only tests that miss edge cases in math, matching, privacy, or offline resilience.
- **Decision:** Enforce a multi-layer pyramid: strict static typing (`tsc`, `ruff`, `mypy`/`pyright`), `>= 85%` coverage target on pure domain logic (`vitest`, `pytest`, `hypothesis` property tests), real integration tests (`httpx`, Postgres, Redis fail-open tests), and Playwright E2E + `@axe-core/playwright` accessibility + `320px–1920px` responsive checks.
- **Alternatives Considered:** Manual clicking only (regressions slip through), mocking away all domain boundaries (hides contract mismatches).
- **Consequences:** Higher upfront setup in Phase 5, followed by fast, high-confidence refactoring across all 29 phases.
