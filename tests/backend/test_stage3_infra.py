from __future__ import annotations

import hashlib
import os
import socketserver
import threading
from pathlib import Path

from app.core.config import reset_settings_cache
from app.core.mfa import compute_totp
from app.core.rate_limit import RedisRateLimiter, auth_rate_limiter
from conftest import auth_headers, create_privileged_user, register_user


class _MiniSMTPHandler(socketserver.StreamRequestHandler):
    """Minimal RFC 5321 localhost SMTP listener for real wire-protocol tests."""

    def handle(self):
        self.wfile.write(b"220 localhost MiniSMTP Ready\r\n")
        self.wfile.flush()
        mail_from = None
        rcpt_to: list[str] = []
        while True:
            raw = self.rfile.readline()
            if not raw:
                break
            line = raw.decode("utf-8", errors="replace").strip()
            upper = line.upper()
            if upper.startswith("EHLO") or upper.startswith("HELO"):
                self.wfile.write(b"250-localhost\r\n250 OK\r\n")
            elif upper.startswith("MAIL FROM:"):
                mail_from = line[10:].strip()
                self.wfile.write(b"250 OK\r\n")
            elif upper.startswith("RCPT TO:"):
                rcpt_to.append(line[8:].strip())
                self.wfile.write(b"250 OK\r\n")
            elif upper == "DATA":
                self.wfile.write(b"354 End data with <CR><LF>.<CR><LF>\r\n")
                self.wfile.flush()
                chunks: list[bytes] = []
                while True:
                    dline = self.rfile.readline()
                    if not dline or dline in (b".\r\n", b".\n"):
                        break
                    chunks.append(dline)
                self.server.received.append(
                    {
                        "mail_from": mail_from,
                        "rcpt_to": list(rcpt_to),
                        "data": b"".join(chunks).decode("utf-8", errors="replace"),
                    }
                )
                self.wfile.write(b"250 Queued\r\n")
            elif upper == "QUIT":
                self.wfile.write(b"221 Bye\r\n")
                self.wfile.flush()
                break
            else:
                self.wfile.write(b"250 OK\r\n")
            self.wfile.flush()


class _MiniSMTPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

    def __init__(self):
        self.received: list[dict] = []
        super().__init__(("127.0.0.1", 0), _MiniSMTPHandler)


def test_real_smtp_wire_protocol_and_dev_token_suppression(client):
    register_user(client, email="smtp.user@example.com", full_name="SMTP User", role="farmer")
    server = _MiniSMTPServer()
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    old_env = {k: os.environ.get(k) for k in ("EMAIL_BACKEND", "SMTP_HOST", "SMTP_PORT", "SMTP_USE_TLS", "SMTP_USE_SSL", "SMTP_FROM")}
    try:
        os.environ["EMAIL_BACKEND"] = "smtp"
        os.environ["SMTP_HOST"] = "127.0.0.1"
        os.environ["SMTP_PORT"] = str(port)
        os.environ["SMTP_USE_TLS"] = "false"
        os.environ["SMTP_USE_SSL"] = "false"
        os.environ["SMTP_FROM"] = "no-reply@example.com"
        reset_settings_cache()

        resp = client.post("/api/v1/auth/forgot-password", json={"email": "smtp.user@example.com"})
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body["adapter"] == "smtp"
        assert body["dev_token"] is None  # Must be suppressed when SMTP actually sends!
        assert len(server.received) == 1
        assert "smtp.user@example.com" in server.received[0]["rcpt_to"][0]
        assert "Reset token" in server.received[0]["data"]
    finally:
        server.shutdown()
        server.server_close()
        for k, v in old_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        reset_settings_cache()


def test_binary_document_upload_download_and_security(client, tmp_path: Path):
    farmer = register_user(client, email="doc.farmer@example.com", full_name="Doc Farmer", role="farmer")
    outsider = register_user(client, email="doc.outsider@example.com", full_name="Doc Outsider", role="buyer", country_code="AE")
    farmer_org = farmer["user"]["organizations"][0]["id"]

    old_dir = os.environ.get("LOCAL_UPLOAD_DIR")
    old_max = os.environ.get("MAX_UPLOAD_BYTES")
    os.environ["LOCAL_UPLOAD_DIR"] = str(tmp_path / "uploads")
    os.environ["MAX_UPLOAD_BYTES"] = "65536"
    os.environ["STORAGE_BACKEND"] = "local"
    reset_settings_cache()

    try:
        # 1. Valid PDF upload -> SHA-256 verified download + nosniff + attachment
        pdf_bytes = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"
        expected_sha = hashlib.sha256(pdf_bytes).hexdigest()
        up_pdf = client.post(
            "/api/v1/documents/upload",
            data={
                "organization_id": farmer_org,
                "entity_type": "organization",
                "entity_id": farmer_org,
                "doc_type": "registration_draft",
                "notes": "Test PDF",
            },
            files={"file": ("../../evil_name.pdf", pdf_bytes, "application/pdf")},
            headers=auth_headers(farmer["access_token"]),
        )
        assert up_pdf.status_code == 201, up_pdf.text
        doc_meta = up_pdf.json()
        assert doc_meta["verification_status"] == "unverified_user_upload"
        assert doc_meta["sha256"] == expected_sha
        assert ".." not in doc_meta["filename"]
        assert ".." not in doc_meta["storage_key"]

        dl = client.get(f"/api/v1/documents/{doc_meta['id']}/download", headers=auth_headers(farmer["access_token"]))
        assert dl.status_code == 200
        assert dl.content == pdf_bytes
        assert dl.headers.get("x-content-type-options") == "nosniff"
        assert "attachment" in dl.headers.get("content-disposition", "")
        assert dl.headers.get("x-document-sha256") == expected_sha

        # 2. Cross-tenant download blocked (403)
        dl_bad = client.get(f"/api/v1/documents/{doc_meta['id']}/download", headers=auth_headers(outsider["access_token"]))
        assert dl_bad.status_code == 403

        # 3. Valid PNG upload
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfake_minimal_png"
        up_png = client.post(
            "/api/v1/documents/upload",
            data={
                "organization_id": farmer_org,
                "entity_type": "organization",
                "entity_id": farmer_org,
                "doc_type": "produce_photo",
            },
            files={"file": ("banana.png", png_bytes, "image/png")},
            headers=auth_headers(farmer["access_token"]),
        )
        assert up_png.status_code == 201

        # 4. Spoofed .pdf containing executable/HTML bytes REJECTED (400 magic-byte check)
        fake_pdf = client.post(
            "/api/v1/documents/upload",
            data={
                "organization_id": farmer_org,
                "entity_type": "organization",
                "entity_id": farmer_org,
                "doc_type": "bad_doc",
            },
            files={"file": ("shell.pdf", b"MZ\x90\x00fake-executable", "application/pdf")},
            headers=auth_headers(farmer["access_token"]),
        )
        assert fake_pdf.status_code == 400

        # 5. Oversized upload REJECTED (413)
        big = client.post(
            "/api/v1/documents/upload",
            data={
                "organization_id": farmer_org,
                "entity_type": "organization",
                "entity_id": farmer_org,
                "doc_type": "huge_pdf",
            },
            files={"file": ("huge.pdf", b"%PDF-1.4\n" + b"A" * 70000, "application/pdf")},
            headers=auth_headers(farmer["access_token"]),
        )
        assert big.status_code == 413

        # 6. Delete removes DB record and file on disk
        del_resp = client.delete(f"/api/v1/documents/{doc_meta['id']}", headers=auth_headers(farmer["access_token"]))
        assert del_resp.status_code == 200
        assert not (tmp_path / "uploads" / doc_meta["storage_key"]).exists()
    finally:
        if old_dir is None:
            os.environ.pop("LOCAL_UPLOAD_DIR", None)
        else:
            os.environ["LOCAL_UPLOAD_DIR"] = old_dir
        if old_max is None:
            os.environ.pop("MAX_UPLOAD_BYTES", None)
        else:
            os.environ["MAX_UPLOAD_BYTES"] = old_max
        reset_settings_cache()


def test_redis_rate_limiter_unit_and_fallback():
    """Tests RedisRateLimiter atomic INCR+EXPIRE logic with an in-memory fake Redis client."""

    class _FakeRedis:
        def __init__(self):
            self.counts: dict[str, int] = {}
            self.ttls: dict[str, int] = {}

        def incr(self, key: str) -> int:
            self.counts[key] = self.counts.get(key, 0) + 1
            return self.counts[key]

        def expire(self, key: str, seconds: int) -> None:
            self.ttls[key] = seconds

        def ttl(self, key: str) -> int:
            return self.ttls.get(key, 60)

    rl = RedisRateLimiter(_FakeRedis())
    assert rl.check("login:127.0.0.1", limit=2, window_seconds=60) == (True, 0)
    assert rl.check("login:127.0.0.1", limit=2, window_seconds=60) == (True, 0)
    allowed, retry_after = rl.check("login:127.0.0.1", limit=2, window_seconds=60)
    assert allowed is False and retry_after >= 1

    # Confirm default env falls back honestly to in_memory when REDIS_URL is unset
    os.environ.pop("REDIS_URL", None)
    reset_settings_cache()
    auth_rate_limiter.reset()
    assert auth_rate_limiter.active_backend() == "in_memory"


def test_org_invites_mfa_saved_searches_and_integration_status(client):
    create_privileged_user("adm.stage3@example.com", "AdminPass!2026", is_mod=True, is_admin=True)
    adm_tok = client.post("/api/v1/auth/login", json={"email": "adm.stage3@example.com", "password": "AdminPass!2026"}).json()["access_token"]

    fpo = register_user(client, email="inv.fpo@example.com", full_name="Invite FPO", role="fpo_manager")
    farmer = register_user(client, email="inv.farmer@example.com", full_name="Invite Farmer", role="farmer")
    other = register_user(client, email="inv.other@example.com", full_name="Other User", role="farmer")
    fpo_org = fpo["user"]["organizations"][0]["id"]

    # 1. Double-opt-in org invite (works identically for existing & unknown emails -> zero enumeration)
    inv_existing = client.post(
        f"/api/v1/organizations/{fpo_org}/invites",
        json={"email": "inv.farmer@example.com", "role": "farmer"},
        headers=auth_headers(fpo["access_token"]),
    )
    inv_unknown = client.post(
        f"/api/v1/organizations/{fpo_org}/invites",
        json={"email": "nonexistent.person@example.com", "role": "farmer"},
        headers=auth_headers(fpo["access_token"]),
    )
    assert inv_existing.status_code == 201 and inv_unknown.status_code == 201
    assert inv_existing.json()["status"] == inv_unknown.json()["status"] == "invite_processed"
    inv_token = inv_existing.json()["dev_token"]
    assert inv_token

    # Invited user sees pending invite in /invites/mine
    mine = client.get("/api/v1/organizations/invites/mine", headers=auth_headers(farmer["access_token"])).json()
    assert len(mine) == 1 and mine[0]["organization_id"] == fpo_org

    # Wrong user CANNOT accept another email's invite (403)
    wrong_acc = client.post(
        "/api/v1/organizations/invites/accept",
        json={"token": inv_token},
        headers=auth_headers(other["access_token"]),
    )
    assert wrong_acc.status_code == 403

    # Correct user accepts once; replay rejected (400)
    ok_acc = client.post(
        "/api/v1/organizations/invites/accept",
        json={"token": inv_token},
        headers=auth_headers(farmer["access_token"]),
    )
    assert ok_acc.status_code == 200 and ok_acc.json()["organization_id"] == fpo_org
    assert client.post("/api/v1/organizations/invites/accept", json={"token": inv_token}, headers=auth_headers(farmer["access_token"])).status_code == 400

    # 2. RFC 6238 TOTP MFA full lifecycle
    setup = client.post("/api/v1/auth/mfa/setup", headers=auth_headers(farmer["access_token"]))
    assert setup.status_code == 200
    secret = setup.json()["secret"]
    assert setup.json()["otpauth_uri"].startswith("otpauth://totp/")
    assert setup.json()["mfa_enabled"] is False

    # Bad code rejected
    assert client.post("/api/v1/auth/mfa/verify", json={"code": "000000"}, headers=auth_headers(farmer["access_token"])).status_code == 400

    # Valid code enables MFA
    valid_code = compute_totp(secret)
    en = client.post("/api/v1/auth/mfa/verify", json={"code": valid_code}, headers=auth_headers(farmer["access_token"]))
    assert en.status_code == 200 and en.json()["mfa_enabled"] is True
    assert client.get("/api/v1/me", headers=auth_headers(farmer["access_token"])).json()["mfa_enabled"] is True

    # Setup again blocked while enabled
    assert client.post("/api/v1/auth/mfa/setup", headers=auth_headers(farmer["access_token"])).status_code == 409

    # Disable requires valid code
    assert client.post("/api/v1/auth/mfa/disable", json={"code": "999999"}, headers=auth_headers(farmer["access_token"])).status_code == 400
    dis = client.post("/api/v1/auth/mfa/disable", json={"code": compute_totp(secret)}, headers=auth_headers(farmer["access_token"]))
    assert dis.status_code == 200 and dis.json()["mfa_enabled"] is False

    # 3. Saved searches CRUD (user-scoped)
    ss = client.post(
        "/api/v1/saved-searches",
        json={"name": "UAE G9 Banana", "query": "Cavendish", "category_slug": "fresh-fruits", "destination_country": "AE", "currency_code": "USD", "alert_enabled": True},
        headers=auth_headers(farmer["access_token"]),
    )
    assert ss.status_code == 201
    sid = ss.json()["id"]
    assert len(client.get("/api/v1/saved-searches", headers=auth_headers(farmer["access_token"])).json()) == 1
    assert len(client.get("/api/v1/saved-searches", headers=auth_headers(other["access_token"])).json()) == 0
    assert client.delete(f"/api/v1/saved-searches/{sid}", headers=auth_headers(other["access_token"])).status_code == 404
    assert client.delete(f"/api/v1/saved-searches/{sid}", headers=auth_headers(farmer["access_token"])).status_code == 200

    # 4. Integration status (admin-only on both paths)
    assert client.get("/api/v1/integration-status", headers=auth_headers(farmer["access_token"])).status_code == 403
    assert client.get("/api/v1/admin/integration-status", headers=auth_headers(farmer["access_token"])).status_code == 403
    st = client.get("/api/v1/integration-status", headers=auth_headers(adm_tok))
    assert st.status_code == 200
    st_json = st.json()
    assert st_json["payments"]["adapter"] == "disabled_no_escrow"
    assert st_json["payments"]["is_escrow"] is False
    assert st_json["ai"]["adapter"] == "deterministic-local"
    assert st_json["email"]["adapter"] == "local_dev_no_smtp"
    assert st_json["rate_limit"]["adapter"] == "in_memory"
    assert client.get("/api/v1/admin/integration-status", headers=auth_headers(adm_tok)).status_code == 200
