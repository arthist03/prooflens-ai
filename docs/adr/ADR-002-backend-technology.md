# ADR-002: Backend Technology & Architecture (FastAPI Modular Monolith)

- **Status:** Accepted (2026-12-29)
- **Context:** Optional Mode B requires REST APIs for public benchmarks, anonymous feedback, model metadata, and optional async document/ML endpoints while fitting `$0/month` free tiers and sharing Python ML/CV libraries.
- **Decision:** Build Mode B as a **FastAPI (Python 3.10+) Modular Monolith** layered cleanly as `API -> Service -> Repository -> Cache/Adapters`, using Pydantic v2 and `uv`.
- **Alternatives Considered:** Microservices (exceeds free container budgets and adds network/distributed transaction overhead), Node/Express (splits ML Python stack across two backend languages), Django (heavier sync defaults than needed when frontend is React SPA).
- **Consequences:** Single deployable unit, fast local ACID transactions, automatic OpenAPI docs, unified Python runtime with Mode C; requires strict module boundaries (`MODULE_BOUNDARIES.md`) so heavy workers can be split out later only if needed.
