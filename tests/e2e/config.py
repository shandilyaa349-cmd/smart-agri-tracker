"""Configuration for Farmer-to-World Playwright E2E test suite."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
WEB_DIR = REPO_ROOT / "apps" / "web"
E2E_DIR = Path(__file__).resolve().parent
SCREENSHOT_DIR = Path(
    os.environ.get("E2E_SCREENSHOT_DIR", str(REPO_ROOT / "docs" / "qa-screenshots"))
)

WEB_HOST = os.environ.get("E2E_WEB_HOST", "127.0.0.1")
WEB_PORT = int(os.environ.get("E2E_WEB_PORT", "3000"))
API_HOST = os.environ.get("E2E_API_HOST", "127.0.0.1")
API_PORT = int(os.environ.get("E2E_API_PORT", "8000"))

WEB_BASE_URL = os.environ.get("E2E_WEB_URL", f"http://{WEB_HOST}:{WEB_PORT}").rstrip("/")
API_BASE_URL = os.environ.get("E2E_API_URL", f"http://{API_HOST}:{API_PORT}").rstrip("/")

# PostgreSQL 16 connection URL supplied at runtime (never commit real secrets).
DATABASE_URL = os.environ.get("E2E_DATABASE_URL") or os.environ.get("DATABASE_URL", "")
SEED_PASSWORD = (
    os.environ.get("E2E_SEED_PASSWORD")
    or os.environ.get("SEED_REVIEWER_PASSWORD")
    or "LocalDevOnly!ChangeMe2026"
)

VIEWPORT_DESKTOP = {"width": 1280, "height": 900}
VIEWPORT_MOBILE_390 = {"width": 390, "height": 844}
VIEWPORT_MOBILE_360 = {"width": 360, "height": 800}

TIMEOUT_MS = int(os.environ.get("E2E_TIMEOUT_MS", "20000"))
HEALTH_TIMEOUT_S = int(os.environ.get("E2E_HEALTH_TIMEOUT_S", "60"))


@dataclass(frozen=True)
class SyntheticAccount:
    email: str
    role: str
    password: str = SEED_PASSWORD


SYNTHETIC_ACCOUNTS = {
    "farmer": SyntheticAccount("reviewer.farmer@example.com", "farmer"),
    "fpo": SyntheticAccount("reviewer.fpo@example.com", "fpo_manager"),
    "buyer": SyntheticAccount("reviewer.buyer@example.com", "buyer"),
    "moderator": SyntheticAccount("reviewer.moderator@example.com", "moderator"),
    "admin": SyntheticAccount("reviewer.admin@example.com", "admin"),
}

PUBLIC_ROUTES = [
    "/",
    "/categories",
    "/catalog",
    "/demands",
    "/suppliers",
    "/lanes/in-ae",
    "/about",
    "/privacy",
    "/terms",
    "/support",
    "/delete-account",
]
