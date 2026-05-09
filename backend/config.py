"""Configuration settings loaded from environment variables."""

import os
from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings from environment."""

    DATABASE_URL: str = "sqlite+aiosqlite:///./webhookcatch.db"
    SECRET_KEY: str = "change-me-in-production-use-random-32-char-string"
    MAX_PAYLOAD_SIZE: int = 10 * 1024 * 1024  # 10MB
    RATE_LIMIT: int = 100  # requests per minute per IP
    API_PREFIX: str = "/api/v1"
    CORS_ORIGINS: list[str] = ["*"]
    RETENTION_CHECK_INTERVAL: int = 3600  # seconds between retention cleanup runs

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
