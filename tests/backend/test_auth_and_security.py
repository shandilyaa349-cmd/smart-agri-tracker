from __future__ import annotations

import os
from pydantic import ValidationError
import pytest

from app.core.config import Settings
from conftest import auth_headers, register_user


def test_health_and_ready(client):
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert h.headers.get("x-content-type-options") == "nosniff"

    r = client.get("/ready")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"
    assert r.json()["database"] == "ok"


def test_signup_login_refresh_rotation_and_logout(client):
    reg = register_user(client, email="farmer1@example.com", full_name="Asha Patil", role="farmer")
    assert reg["token_type"] == "bearer"
    assert reg["user"]["roles"] == ["farmer"]
    assert len(reg["user"]["organizations"]) == 1

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "farmer1@example.com",
            "password": "StrongPass!2026",
            "full_name": "Duplicate",
            "role": "farmer",
        },
    )
    assert dup.status_code == 409

    # Self-registering as admin/moderator rejected
    bad_role = client.post(
        "/api/v1/auth/register",
        json={
            "email": "hacker@example.com",
            "password": "StrongPass!2026",
            "full_name": "Bad Actor",
            "role": "admin",
        },
    )
    assert bad_role.status_code == 422

    # Login works
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "farmer1@example.com", "password": "StrongPass!2026"},
    )
    assert login_resp.status_code == 200
    old_refresh = login_resp.json()["refresh_token"]

    # Wrong password rejected
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "farmer1@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Refresh rotates token
    ref_resp = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert ref_resp.status_code == 200
    new_refresh = ref_resp.json()["refresh_token"]
    assert new_refresh != old_refresh

    # Reusing old revoked refresh token fails AND revokes family (new_refresh too!)
    reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert reuse.status_code == 401
    after_reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert after_reuse.status_code == 401

    # Logout revokes refresh token
    fresh = client.post(
        "/api/v1/auth/login",
        json={"email": "farmer1@example.com", "password": "StrongPass!2026"},
    ).json()
    out = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": fresh["refresh_token"]},
        headers=auth_headers(fresh["access_token"]),
    )
    assert out.status_code == 200
    assert (
        client.post("/api/v1/auth/refresh", json={"refresh_token": fresh["refresh_token"]}).status_code
        == 401
    )


def test_account_deletion_anonymizes_and_blocks_login(client):
    reg = register_user(client, email="delete.me@example.com", full_name="Temp User", role="buyer")
    token = reg["access_token"]
    refresh = reg["refresh_token"]
    user_id = reg["user"]["id"]

    # Wrong confirm string rejected
    bad_del = client.request(
        "DELETE",
        "/api/v1/auth/account",
        json={"confirm": "NO"},
        headers=auth_headers(token),
    )
    assert bad_del.status_code == 422

    # Wrong password rejected
    bad_pw = client.request(
        "DELETE",
        "/api/v1/auth/account",
        json={"confirm": "DELETE", "password": "WrongPassword!"},
        headers=auth_headers(token),
    )
    assert bad_pw.status_code == 400

    # Valid account deletion
    deleted = client.request(
        "DELETE",
        "/api/v1/auth/account",
        json={"confirm": "DELETE", "password": "StrongPass!2026"},
        headers=auth_headers(token),
    )
    assert deleted.status_code == 200
    assert deleted.json()["status"] == "deleted"
    assert deleted.json()["anonymized_user_id"] == user_id

    # Access token no longer accepted
    assert client.get("/api/v1/me", headers=auth_headers(token)).status_code == 401
    # Refresh token revoked
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": refresh}).status_code == 401
    # Original email can no longer login
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "delete.me@example.com", "password": "StrongPass!2026"},
        ).status_code
        == 401
    )


def test_auth_rate_limiting(client):
    os.environ["RATE_LIMIT_AUTH_PER_MINUTE"] = "3"
    from app.core.config import reset_settings_cache
    from app.core.rate_limit import auth_rate_limiter

    reset_settings_cache()
    auth_rate_limiter.reset()

    for _ in range(3):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "pw"},
        )
        assert resp.status_code == 401

    limited = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "pw"},
    )
    assert limited.status_code == 429
    assert "retry-after" in limited.headers


def test_production_config_guards():
    strong_secret = "k9X#mP2vQ8rL4tW6zB1nC3jF5hG7dS0aE9uY2wR4"
    pg_url = "postgresql+psycopg://ftw_user:strongpw@db.internal:5432/ftw_prod"

    # Valid production config passes
    ok = Settings(
        APP_ENV="production",
        DEBUG=False,
        DATABASE_URL=pg_url,
        JWT_SECRET=strong_secret,
        CORS_ORIGINS="https://app.farmertoworld.example",
    )
    assert ok.is_production is True

    # Weak/default secret rejected
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DATABASE_URL=pg_url,
            JWT_SECRET="dev-only-insecure-change-me-key-000000000000",
            CORS_ORIGINS="https://app.farmertoworld.example",
        )

    # Short secret rejected
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DATABASE_URL=pg_url,
            JWT_SECRET="short-key-123",
            CORS_ORIGINS="https://app.farmertoworld.example",
        )

    # SQLite rejected in production
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DATABASE_URL="sqlite:///./prod.db",
            JWT_SECRET=strong_secret,
            CORS_ORIGINS="https://app.farmertoworld.example",
        )

    # Localhost CORS rejected in production
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DATABASE_URL=pg_url,
            JWT_SECRET=strong_secret,
            CORS_ORIGINS="http://localhost:3000",
        )

    # Wildcard CORS rejected in production
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DATABASE_URL=pg_url,
            JWT_SECRET=strong_secret,
            CORS_ORIGINS="*",
        )

    # DEBUG=True rejected in production
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            DEBUG=True,
            DATABASE_URL=pg_url,
            JWT_SECRET=strong_secret,
            CORS_ORIGINS="https://app.farmertoworld.example",
        )
