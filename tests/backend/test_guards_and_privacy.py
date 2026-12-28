from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from conftest import auth_headers, create_privileged_user, register_user

BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"


def test_seed_script_refuses_production():
    env = os.environ.copy()
    env["APP_ENV"] = "production"
    env["DATABASE_URL"] = "postgresql+psycopg://u:p@db.internal:5432/prod"
    env["JWT_SECRET"] = "k9X#mP2vQ8rL4tW6zB1nC3jF5hG7dS0aE9uY2wR4"
    env["CORS_ORIGINS"] = "https://app.farmertoworld.example"
    env.pop("ALLOW_PRODUCTION_SEED", None)

    proc = subprocess.run(
        [sys.executable, str(BACKEND_DIR / "scripts" / "seed_dev.py")],
        env=env,
        capture_output=True,
        text=True,
    )
    assert proc.returncode != 0
    assert "REFUSED" in (proc.stderr + proc.stdout)


def test_pooled_lot_hides_private_contributions_from_outsiders(client):
    create_privileged_user("modp@example.com", "ModPass!2026", is_mod=True)
    mod_token = client.post(
        "/api/v1/auth/login",
        json={"email": "modp@example.com", "password": "ModPass!2026"},
    ).json()["access_token"]

    farmer = register_user(client, email="pfarm@example.com", full_name="Private Grower", role="farmer")
    fpo = register_user(client, email="pfpo@example.com", full_name="Pool FPO", role="fpo_manager")
    outsider = register_user(client, email="pout@example.com", full_name="Other Buyer", role="buyer", country_code="AE")

    lot = client.post(
        "/api/v1/lots",
        json={
            "organization_id": farmer["user"]["organizations"][0]["id"],
            "crop_name": "Banana",
            "grade": "A",
            "quantity_total": "10",
            "unit": "mt",
        },
        headers=auth_headers(farmer["access_token"]),
    ).json()

    pool = client.post(
        "/api/v1/pooled-lots",
        json={
            "organization_id": fpo["user"]["organizations"][0]["id"],
            "title": "Public Pool",
            "crop_name": "Banana",
            "grade": "A",
            "unit": "mt",
        },
        headers=auth_headers(fpo["access_token"]),
    ).json()

    # Outsider CANNOT attach document metadata to farmer's lot
    bad_doc = client.post(
        "/api/v1/documents",
        json={
            "organization_id": outsider["user"]["organizations"][0]["id"],
            "entity_type": "lot",
            "entity_id": lot["id"],
            "doc_type": "certificate",
            "filename": "spoof.pdf",
            "mime_type": "application/pdf",
            "size_bytes": 100,
        },
        headers=auth_headers(outsider["access_token"]),
    )
    assert bad_doc.status_code == 403

    # Farmer authorizes FPO manager on farmer org before pooling
    client.post(
        f"/api/v1/organizations/{farmer['user']['organizations'][0]['id']}/members",
        json={"email": "pfpo@example.com", "role": "fpo_manager"},
        headers=auth_headers(farmer["access_token"]),
    )

    resp_c = client.post(
        f"/api/v1/pooled-lots/{pool['id']}/contributions",
        json={"lot_id": lot["id"], "quantity": "5", "consent_given": True},
        headers=auth_headers(fpo["access_token"]),
    )
    assert resp_c.status_code == 201

    # Approve pooled lot directly via DB for test visibility
    from app.core.database import get_session_factory
    from app.fpo.models import PooledLot

    db = get_session_factory()()
    try:
        p = db.get(PooledLot, pool["id"])
        p.moderation_status = "approved"
        db.commit()
    finally:
        db.close()

    # FPO sees individual contributions
    fpo_view = client.get(f"/api/v1/pooled-lots/{pool['id']}", headers=auth_headers(fpo["access_token"])).json()
    assert fpo_view["contribution_count"] == 1
    assert len(fpo_view["contributions"]) == 1

    # Unrelated buyer sees aggregate count/total ONLY, never farmer org/lot details
    outsider_view = client.get(
        f"/api/v1/pooled-lots/{pool['id']}",
        headers=auth_headers(outsider["access_token"]),
    ).json()
    assert outsider_view["total_quantity"] == "5"
    assert outsider_view["contribution_count"] == 1
    assert outsider_view["contributions"] is None

    # Release contribution restores stock to farmer lot
    contrib_id = fpo_view["contributions"][0]["id"]
    rel = client.delete(
        f"/api/v1/pooled-lots/{pool['id']}/contributions/{contrib_id}",
        headers=auth_headers(fpo["access_token"]),
    )
    assert rel.status_code == 200
    lot_after = client.get(f"/api/v1/lots/{lot['id']}", headers=auth_headers(farmer["access_token"])).json()
    assert lot_after["quantity_available"] == "10"
    assert lot_after["quantity_reserved"] == "0"
    _ = mod_token
