from __future__ import annotations

from conftest import auth_headers, create_privileged_user, register_user


def _login(client, email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_tenant_isolation_and_idor_protection(client):
    f1 = register_user(client, email="f1@example.com", full_name="Farmer One", role="farmer")
    f2 = register_user(client, email="f2@example.com", full_name="Farmer Two", role="farmer")
    f1_org = f1["user"]["organizations"][0]["id"]

    # Farmer 1 creates farm & lot
    farm = client.post(
        "/api/v1/farms",
        json={"organization_id": f1_org, "name": "Farm Alpha", "country_code": "IN"},
        headers=auth_headers(f1["access_token"]),
    )
    assert farm.status_code == 201
    farm_id = farm.json()["id"]

    lot = client.post(
        "/api/v1/lots",
        json={
            "organization_id": f1_org,
            "farm_id": farm_id,
            "crop_name": "Banana",
            "variety": "G9 Cavendish",
            "category_slug": "fresh-fruits",
            "grade": "Export Grade A",
            "quantity_total": "10",
            "unit": "mt",
            "price_per_unit": "350",
            "currency_code": "USD",
            "client_draft_id": "offline-draft-123",
        },
        headers=auth_headers(f1["access_token"]),
    )
    assert lot.status_code == 201
    lot_id = lot.json()["id"]

    # Idempotent offline draft retry returns same lot
    lot_retry = client.post(
        "/api/v1/lots",
        json={
            "organization_id": f1_org,
            "farm_id": farm_id,
            "crop_name": "Banana",
            "grade": "Export Grade A",
            "quantity_total": "10",
            "unit": "mt",
            "client_draft_id": "offline-draft-123",
        },
        headers=auth_headers(f1["access_token"]),
    )
    assert lot_retry.status_code == 201
    assert lot_retry.json()["id"] == lot_id

    # Farmer 2 CANNOT access Farmer 1's org, farm, lot, or ledger
    assert client.get(f"/api/v1/organizations/{f1_org}", headers=auth_headers(f2["access_token"])).status_code == 403
    assert client.get(f"/api/v1/farms/{farm_id}", headers=auth_headers(f2["access_token"])).status_code == 403
    assert client.get(f"/api/v1/lots/{lot_id}", headers=auth_headers(f2["access_token"])).status_code == 403
    assert client.get(f"/api/v1/lots/{lot_id}/ledger", headers=auth_headers(f2["access_token"])).status_code == 403

    # Farmer 2 CANNOT create a lot inside Farmer 1's org
    idor_create = client.post(
        "/api/v1/lots",
        json={
            "organization_id": f1_org,
            "crop_name": "Rice",
            "grade": "A",
            "quantity_total": "5",
            "unit": "mt",
        },
        headers=auth_headers(f2["access_token"]),
    )
    assert idor_create.status_code == 403

    # Document metadata forces unverified_user_upload and isolates tenants
    doc = client.post(
        "/api/v1/documents",
        json={
            "organization_id": f1_org,
            "entity_type": "lot",
            "entity_id": lot_id,
            "doc_type": "packing_list",
            "filename": "pack.pdf",
            "mime_type": "application/pdf",
            "size_bytes": 1024,
        },
        headers=auth_headers(f1["access_token"]),
    )
    assert doc.status_code == 201
    assert doc.json()["verification_status"] == "unverified_user_upload"
    assert client.get(f"/api/v1/documents/{doc.json()['id']}", headers=auth_headers(f2["access_token"])).status_code == 403


def test_end_to_end_listing_rfq_matching_pooling_quotes_orders(client):
    create_privileged_user("mod@example.com", "ModPass!2026", is_mod=True)
    mod_token = _login(client, "mod@example.com", "ModPass!2026")

    farmer = register_user(client, email="grower@example.com", full_name="Ravi Kale", role="farmer")
    fpo = register_user(client, email="fpo@example.com", full_name="Khandesh FPO", role="fpo_manager")
    buyer = register_user(client, email="buyer@example.com", full_name="Dubai Importer", role="buyer", country_code="AE")

    farmer_org = farmer["user"]["organizations"][0]["id"]
    fpo_org = fpo["user"]["organizations"][0]["id"]
    buyer_org = buyer["user"]["organizations"][0]["id"]

    # Farmer creates 10 MT Banana lot
    lot = client.post(
        "/api/v1/lots",
        json={
            "organization_id": farmer_org,
            "crop_name": "Banana",
            "variety": "G9 Cavendish",
            "category_slug": "fresh-fruits",
            "grade": "Export Grade A",
            "quantity_total": "10",
            "unit": "mt",
            "price_per_unit": "350",
            "currency_code": "USD",
            "origin_country": "IN",
            "origin_region": "Jalgaon",
        },
        headers=auth_headers(farmer["access_token"]),
    ).json()

    # FPO creates pooled lot
    pool = client.post(
        "/api/v1/pooled-lots",
        json={
            "organization_id": fpo_org,
            "title": "Jalgaon G9 Pool",
            "crop_name": "Banana",
            "variety": "G9 Cavendish",
            "category_slug": "fresh-fruits",
            "grade": "Export Grade A",
            "unit": "mt",
            "target_quantity": "20",
            "origin_country": "IN",
        },
        headers=auth_headers(fpo["access_token"]),
    ).json()

    # Cross-tenant IDOR guard: unrelated FPO CANNOT drain farmer's lot even with consent_given=True
    idor_pool = client.post(
        f"/api/v1/pooled-lots/{pool['id']}/contributions",
        json={"lot_id": lot["id"], "quantity": "6", "consent_given": True},
        headers=auth_headers(fpo["access_token"]),
    )
    assert idor_pool.status_code == 403

    # Farmer authorizes FPO manager on farmer_org so pooling can proceed cleanly
    add_mem = client.post(
        f"/api/v1/organizations/{farmer_org}/members",
        json={"email": "fpo@example.com", "role": "fpo_manager"},
        headers=auth_headers(farmer["access_token"]),
    )
    assert add_mem.status_code == 201

    # Contribution without consent rejected
    no_consent = client.post(
        f"/api/v1/pooled-lots/{pool['id']}/contributions",
        json={"lot_id": lot["id"], "quantity": "6", "consent_given": False},
        headers=auth_headers(fpo["access_token"]),
    )
    assert no_consent.status_code == 400

    # Valid contribution of 6 MT succeeds
    c1 = client.post(
        f"/api/v1/pooled-lots/{pool['id']}/contributions",
        json={"lot_id": lot["id"], "quantity": "6", "consent_given": True, "agreed_farmer_rate": "28000", "currency_code": "INR"},
        headers=auth_headers(fpo["access_token"]),
    )
    assert c1.status_code == 201

    # Anti-oversell: attempting to allocate another 6 MT from 4 MT remaining FAILS with 409!
    oversell = client.post(
        f"/api/v1/pooled-lots/{pool['id']}/contributions",
        json={"lot_id": lot["id"], "quantity": "6", "consent_given": True},
        headers=auth_headers(fpo["access_token"]),
    )
    assert oversell.status_code == 409

    # Verify farmer ledger recorded initial (10) and pool_allocation (-6) -> balance 4
    ledger = client.get(f"/api/v1/lots/{lot['id']}/ledger", headers=auth_headers(farmer["access_token"])).json()
    assert len(ledger) == 2
    assert ledger[1]["entry_type"] == "pool_allocation"
    assert ledger[1]["balance_after"] == "4"

    # Publish listing (starts pending_review -> hidden from public search)
    listing = client.post(
        "/api/v1/listings",
        json={
            "seller_organization_id": fpo_org,
            "pooled_lot_id": pool["id"],
            "title": "Export G9 Cavendish Banana",
            "crop_name": "Banana",
            "variety": "G9 Cavendish",
            "category_slug": "fresh-fruits",
            "grade": "Export Grade A",
            "available_quantity": "6000",
            "unit": "kg",
            "price_per_unit": "0.40",
            "currency_code": "USD",
            "origin_country": "IN",
        },
        headers=auth_headers(fpo["access_token"]),
    ).json()
    assert client.get("/api/v1/listings?q=Cavendish").json()["total"] == 0

    # Non-moderator cannot approve
    assert (
        client.post(
            f"/api/v1/admin/listings/{listing['id']}/decision",
            json={"decision": "approved"},
            headers=auth_headers(fpo["access_token"]),
        ).status_code
        == 403
    )

    # Moderator approves listing -> visible in search
    assert (
        client.post(
            f"/api/v1/admin/listings/{listing['id']}/decision",
            json={"decision": "approved", "notes": "Clean test listing"},
            headers=auth_headers(mod_token),
        ).status_code
        == 200
    )
    search_resp = client.get("/api/v1/listings?q=Cavendish&category=fresh-fruits").json()
    assert search_resp["total"] == 1

    # Buyer creates RFQ & moderator approves
    rfq = client.post(
        "/api/v1/rfqs",
        json={
            "organization_id": buyer_org,
            "crop_name": "Banana",
            "category_slug": "fresh-fruits",
            "variety": "G9 Cavendish",
            "grade_required": "Export Grade A",
            "quantity_required": "6",
            "unit": "mt",
            "origin_country_preference": "IN",
            "destination_country": "AE",
        },
        headers=auth_headers(buyer["access_token"]),
    ).json()
    client.post(
        f"/api/v1/admin/rfqs/{rfq['id']}/decision",
        json={"decision": "approved"},
        headers=auth_headers(mod_token),
    )

    # Deterministic rule-based matching converts 6000 kg == 6 mt cleanly
    match_resp = client.get(
        f"/api/v1/matches/for-rfq/{rfq['id']}",
        headers=auth_headers(buyer["access_token"]),
    ).json()
    assert match_resp["ai_used"] is False
    assert match_resp["engine"] == "deterministic-rule-v1"
    assert len(match_resp["matches"]) == 1
    assert match_resp["matches"][0]["score"] == 100
    assert any("100%" in r for r in match_resp["matches"][0]["reasons"])
    assert len(match_resp["matches"][0]["limitations"]) > 0

    # Foreign lot_id rejected when seller_organization_id does not own the lot
    bad_quote = client.post(
        "/api/v1/quotes",
        json={
            "rfq_id": rfq["id"],
            "seller_organization_id": fpo_org,
            "lot_id": lot["id"],
            "quantity": "6",
            "unit": "mt",
            "unit_price": "420",
            "currency_code": "USD",
        },
        headers=auth_headers(fpo["access_token"]),
    )
    assert bad_quote.status_code == 403

    # Quote versioning: v1 -> v2
    q1 = client.post(
        "/api/v1/quotes",
        json={
            "rfq_id": rfq["id"],
            "seller_organization_id": fpo_org,
            "pooled_lot_id": pool["id"],
            "quantity": "6",
            "unit": "mt",
            "unit_price": "420",
            "currency_code": "USD",
            "incoterm": "FOB",
            "idempotency_key": "q-idem-001",
        },
        headers=auth_headers(fpo["access_token"]),
    ).json()
    assert q1["current_version"] == 1
    assert q1["total_amount"] == "2520"

    q2 = client.post(
        f"/api/v1/quotes/{q1['id']}/revise",
        json={"unit_price": "400", "notes": "Revised cooperative offer"},
        headers=auth_headers(fpo["access_token"]),
    ).json()
    assert q2["current_version"] == 2
    assert q2["total_amount"] == "2400"
    assert len(q2["versions"]) == 2

    # Atomic quote acceptance creates manual Order ONCE (idempotent replay)
    acc1 = client.post(
        f"/api/v1/quotes/{q1['id']}/accept",
        json={"idempotency_key": "accept-key-1"},
        headers=auth_headers(buyer["access_token"]),
    )
    assert acc1.status_code == 200
    assert acc1.json()["already_accepted"] is False
    order_id = acc1.json()["order"]["id"]
    assert acc1.json()["order"]["is_escrow"] is False

    acc2 = client.post(
        f"/api/v1/quotes/{q1['id']}/accept",
        json={"idempotency_key": "accept-key-1"},
        headers=auth_headers(buyer["access_token"]),
    )
    assert acc2.status_code == 200
    assert acc2.json()["already_accepted"] is True
    assert acc2.json()["order"]["id"] == order_id

    orders = client.get("/api/v1/orders", headers=auth_headers(buyer["access_token"])).json()
    assert len(orders) == 1


def test_messaging_isolation_and_ugc_report_block_moderation(client):
    create_privileged_user("mod2@example.com", "ModPass!2026", is_mod=True)
    mod_token = _login(client, "mod2@example.com", "ModPass!2026")

    alice = register_user(client, email="alice@example.com", full_name="Alice", role="farmer")
    bob = register_user(client, email="bob@example.com", full_name="Bob", role="buyer", country_code="AE")
    eve = register_user(client, email="eve@example.com", full_name="Eve Outsider", role="buyer", country_code="US")

    # Alice creates & moderator approves listing
    alice_org = alice["user"]["organizations"][0]["id"]
    listing = client.post(
        "/api/v1/listings",
        json={
            "seller_organization_id": alice_org,
            "title": "Basmati Lot",
            "crop_name": "Rice",
            "category_slug": "grains-rice",
            "grade": "A",
            "available_quantity": "15",
            "unit": "mt",
            "currency_code": "USD",
            "origin_country": "IN",
        },
        headers=auth_headers(alice["access_token"]),
    ).json()
    client.post(
        f"/api/v1/admin/listings/{listing['id']}/decision",
        json={"decision": "approved"},
        headers=auth_headers(mod_token),
    )

    # Alice starts conversation with Bob
    conv = client.post(
        "/api/v1/conversations",
        json={
            "participant_user_id": bob["user"]["id"],
            "subject": "Basmati inquiry",
            "initial_message": "Hello Bob",
        },
        headers=auth_headers(alice["access_token"]),
    ).json()

    # Outsider Eve CANNOT read or post messages
    assert (
        client.get(
            f"/api/v1/conversations/{conv['id']}/messages",
            headers=auth_headers(eve["access_token"]),
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/conversations/{conv['id']}/messages",
            json={"body": "Sneaky"},
            headers=auth_headers(eve["access_token"]),
        ).status_code
        == 403
    )

    # Bob reports listing & blocks Alice
    rep = client.post(
        "/api/v1/reports",
        json={
            "target_type": "listing",
            "target_id": listing["id"],
            "reason": "misleading_claim",
            "details": "Test UGC report",
        },
        headers=auth_headers(bob["access_token"]),
    )
    assert rep.status_code == 201
    report_id = rep.json()["id"]

    blk = client.post(
        "/api/v1/blocks",
        json={"blocked_user_id": alice["user"]["id"], "reason": "No further contact"},
        headers=auth_headers(bob["access_token"]),
    )
    assert blk.status_code == 201

    # Blocked user's listings disappear for Bob
    bob_view = client.get("/api/v1/listings", headers=auth_headers(bob["access_token"])).json()
    assert bob_view["total"] == 0

    # Messaging blocked both ways
    assert (
        client.post(
            f"/api/v1/conversations/{conv['id']}/messages",
            json={"body": "Are you there?"},
            headers=auth_headers(alice["access_token"]),
        ).status_code
        == 403
    )

    # Moderator sees and resolves report
    queue = client.get("/api/v1/admin/reports", headers=auth_headers(mod_token)).json()
    assert any(r["id"] == report_id for r in queue)

    resolved = client.post(
        f"/api/v1/admin/reports/{report_id}/decision",
        json={"status": "resolved", "resolution_notes": "Reviewed and handled"},
        headers=auth_headers(mod_token),
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"
