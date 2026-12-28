from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import reset_settings_cache  # noqa: E402
from app.core.database import Base, configure_database, get_session_factory  # noqa: E402
from app.core.rate_limit import auth_rate_limiter  # noqa: E402
from app.core.security import hash_password  # noqa: E402
import app.models  # noqa: E402, F401
from app.auth.models import User  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_ftw.db"
    db_url = os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{db_file}"

    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = db_url
    os.environ["JWT_SECRET"] = "test-only-random-value-that-is-over-32-chars-long-987654"
    os.environ["RATE_LIMIT_ENABLED"] = "true"
    os.environ["RATE_LIMIT_AUTH_PER_MINUTE"] = "100"
    reset_settings_cache()
    auth_rate_limiter.reset()

    engine = configure_database(db_url)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    app = create_app()
    with TestClient(app) as tc:
        yield tc

    engine.dispose()


def register_user(
    client: TestClient,
    *,
    email: str,
    full_name: str,
    role: str = "farmer",
    password: str = "StrongPass!2026",
    org_name: str | None = None,
    country_code: str = "IN",
) -> dict:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "role": role,
            "organization_name": org_name or f"{full_name} Org",
            "country_code": country_code,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def create_privileged_user(email: str, password: str, *, is_mod: bool = False, is_admin: bool = False) -> User:
    SessionLocal = get_session_factory()
    db = SessionLocal()
    try:
        user = User(
            email=email,
            password_hash=hash_password(password),
            full_name="Platform Staff",
            country_code="IN",
            is_active=True,
            is_deleted=False,
            is_moderator=is_mod,
            is_admin=is_admin,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    finally:
        db.close()
