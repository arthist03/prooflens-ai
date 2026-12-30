import json
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict

from app.core.dependencies import CacheDep, DbSessionDep, SettingsDep
from app.repositories.benchmark_repo import BenchmarkRepository

router = APIRouter(tags=["benchmarks"])


class PaginatedBenchmarksResponse(BaseModel):
    model_config = ConfigDict(extra="allow")
    source: str
    cache_status: str
    total: int
    items: list[dict[str, Any]]
    experiments: list[dict[str, Any]] = []


class PaginatedModelsResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    total: int
    items: list[dict[str, Any]]


def _load_static_benchmark_file(path_str: str) -> dict[str, Any] | None:
    candidate = Path(path_str)
    if not candidate.is_absolute():
        # Resolve relative to backend directory or repository root
        backend_rel = Path(__file__).resolve().parents[3] / path_str
        repo_rel = Path(__file__).resolve().parents[4] / path_str.removeprefix("../")
        candidate = backend_rel if backend_rel.exists() else repo_rel
    if not candidate.exists():
        return None
    try:
        loaded = json.loads(candidate.read_text(encoding="utf-8"))
        return loaded if isinstance(loaded, dict) else None
    except (OSError, json.JSONDecodeError):
        return None


@router.get("/benchmarks", response_model=PaginatedBenchmarksResponse)
async def list_benchmarks(
    response: Response,
    session: DbSessionDep,
    cache: CacheDep,
    settings: SettingsDep,
    limit: int = 20,
    offset: int = 0,
) -> PaginatedBenchmarksResponse:
    """
    Return reproducible ML/OCR benchmark metrics using Cache-Aside (Redis -> DB -> artifact JSON).
    """
    safe_limit = min(max(1, limit), 100)
    safe_offset = max(0, offset)
    repo = BenchmarkRepository(session)

    async def _load() -> dict[str, Any]:
        db_runs = await repo.list_evaluation_runs(limit=safe_limit, offset=safe_offset)
        artifact = _load_static_benchmark_file(settings.benchmark_results_path)
        experiments = artifact.get("experiments", []) if artifact else []
        if db_runs["total"] > 0:
            return {
                "source": "database",
                "total": db_runs["total"],
                "items": db_runs["items"],
                "experiments": experiments,
                "dataset": artifact.get("dataset") if artifact else None,
            }
        return {
            "source": "artifact_file" if artifact else "none_recorded",
            "total": len(experiments),
            "items": [],
            "experiments": experiments,
            "dataset": artifact.get("dataset") if artifact else None,
        }

    payload, cache_status = await cache.get_or_set_json(
        f"benchmarks:list:{safe_limit}:{safe_offset}",
        _load,
        ttl_seconds=settings.cache_ttl_seconds,
    )
    response.headers["X-Cache-Status"] = cache_status
    return PaginatedBenchmarksResponse(cache_status=cache_status, **payload)


@router.get("/models", response_model=PaginatedModelsResponse)
async def list_models(
    session: DbSessionDep,
    limit: int = 20,
    offset: int = 0,
) -> PaginatedModelsResponse:
    """List registered ML/CV models cleanly from PostgreSQL/SQLite."""
    safe_limit = min(max(1, limit), 100)
    safe_offset = max(0, offset)
    repo = BenchmarkRepository(session)
    res = await repo.list_models(limit=safe_limit, offset=safe_offset)
    return PaginatedModelsResponse(**res)
