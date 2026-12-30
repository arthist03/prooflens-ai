from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application configuration loaded from environment variables."""

    app_name: str = "ProofLens AI API"
    app_version: str = "0.2.0"
    environment: str = "development"
    log_level: str = "INFO"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    max_request_bytes: int = 10_485_760
    database_url: str = "sqlite+aiosqlite:///./prooflens_dev.db"
    redis_url: str | None = None
    cache_ttl_seconds: int = 120
    rate_limit_rpm: int = 60
    benchmark_results_path: str = "../benchmarks/results/latest_benchmark.json"

    model_config = SettingsConfigDict(
        env_prefix="PROOFLENS_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
