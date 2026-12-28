from __future__ import annotations

import os
from functools import lru_cache
from typing import Literal
from urllib.parse import urlparse

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

WEAK_SECRET_MARKERS = (
    "change-me",
    "changeme",
    "replace-me",
    "default",
    "secret",
    "insecure",
    "dev-only",
    "example",
    "password",
    "test-jwt",
    "supersecret",
    "placeholder",
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_NAME: str = "Farmer-to-World API"
    APP_VERSION: str = "0.1.0"
    APP_ENV: Literal["development", "test", "staging", "production"] = "development"
    DEBUG: bool = False

    DATABASE_URL: str = Field(
        default="sqlite:///./ftw_dev.db",
        description="PostgreSQL URL in staging/production; SQLite permitted only in dev/test.",
    )
    JWT_SECRET: str = Field(
        default="dev-only-insecure-change-me-key-000000000000",
        description="Signing secret for JWT access/refresh tokens.",
    )
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "farmer-to-world-api"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:8081,http://127.0.0.1:3000"
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_AUTH_PER_MINUTE: int = 20
    REDIS_URL: str | None = Field(
        default=None,
        description="Optional Redis URL (e.g. redis://127.0.0.1:6379/0) for shared rate limiting.",
    )

    # Real SMTP email adapter (honest local_dev_no_smtp fallback when unset)
    EMAIL_BACKEND: Literal["local_dev_no_smtp", "smtp"] = "local_dev_no_smtp"
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str = "no-reply@example.com"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    SMTP_TIMEOUT_SECONDS: int = 10

    # Private binary document storage (local private dir or S3-compatible)
    STORAGE_BACKEND: Literal["local", "s3"] = "local"
    LOCAL_UPLOAD_DIR: str = "var/uploads"
    S3_ENDPOINT_URL: str | None = None
    S3_BUCKET: str | None = None
    S3_REGION: str = "us-east-1"
    S3_ACCESS_KEY_ID: str | None = None
    S3_SECRET_ACCESS_KEY: str | None = None
    MAX_UPLOAD_BYTES: int = 10_485_760  # 10 MB

    # Optional dedicated key for encrypting TOTP MFA secrets at rest (derives from JWT_SECRET if unset)
    MFA_ENCRYPTION_KEY: str | None = None

    @property
    def smtp_configured(self) -> bool:
        return self.EMAIL_BACKEND == "smtp" and bool((self.SMTP_HOST or "").strip())

    @property
    def s3_configured(self) -> bool:
        return (
            self.STORAGE_BACKEND == "s3"
            and bool((self.S3_BUCKET or "").strip())
            and bool((self.S3_ACCESS_KEY_ID or "").strip())
            and bool((self.S3_SECRET_ACCESS_KEY or "").strip())
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.strip().lower().startswith("sqlite")

    @model_validator(mode="after")
    def validate_production_guards(self) -> "Settings":
        if self.APP_ENV == "production":
            if self.DEBUG:
                raise ValueError("DEBUG must be False when APP_ENV=production.")

            secret = (self.JWT_SECRET or "").strip()
            if len(secret) < 32:
                raise ValueError(
                    "JWT_SECRET must be at least 32 characters in APP_ENV=production."
                )
            lowered = secret.lower()
            for marker in WEAK_SECRET_MARKERS:
                if marker in lowered:
                    raise ValueError(
                        f"JWT_SECRET contains weak/default marker '{marker}' and is rejected in production."
                    )

            if self.is_sqlite:
                raise ValueError(
                    "SQLite DATABASE_URL is not allowed in APP_ENV=production; use PostgreSQL."
                )
            if not (
                self.DATABASE_URL.startswith("postgresql://")
                or self.DATABASE_URL.startswith("postgresql+psycopg://")
                or self.DATABASE_URL.startswith("postgresql+psycopg2://")
            ):
                raise ValueError(
                    "DATABASE_URL must be a PostgreSQL connection string in APP_ENV=production."
                )

            origins = self.cors_origin_list
            if not origins:
                raise ValueError("CORS_ORIGINS must specify explicit HTTPS origins in production.")
            for origin in origins:
                if origin == "*":
                    raise ValueError("Wildcard '*' is forbidden in CORS_ORIGINS in production.")
                parsed = urlparse(origin)
                host = (parsed.hostname or "").lower()
                if parsed.scheme != "https":
                    raise ValueError(
                        f"CORS origin '{origin}' must use https:// in APP_ENV=production."
                    )
                if host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or host.endswith(".local"):
                    raise ValueError(
                        f"CORS origin '{origin}' must not point to localhost/loopback in production."
                    )
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def reset_settings_cache() -> None:
    get_settings.cache_clear()
