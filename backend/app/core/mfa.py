"""RFC 6238 TOTP MFA helpers implemented purely with Python stdlib.

Zero paid SDKs and zero fragile native crypto build dependencies.
Secrets are encrypted at rest using an HMAC-SHA256 CTR stream + MAC tag
derived from `MFA_ENCRYPTION_KEY` (or domain-separated from `JWT_SECRET`).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote

from app.core.config import get_settings


def generate_totp_secret(length_bytes: int = 20) -> str:
    return base64.b32encode(secrets.token_bytes(length_bytes)).decode("ascii").rstrip("=")


def build_otpauth_uri(secret: str, account_email: str, issuer: str = "Farmer-to-World") -> str:
    label = quote(f"{issuer}:{account_email}")
    return f"otpauth://totp/{label}?secret={secret}&issuer={quote(issuer)}&algorithm=SHA1&digits=6&period=30"


def compute_totp(secret_b32: str, for_time: int | None = None, step: int = 30, digits: int = 6) -> str:
    padded = secret_b32.strip().upper().replace(" ", "")
    padded += "=" * ((8 - len(padded) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    counter = int((for_time if for_time is not None else time.time()) // step)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**digits)).zfill(digits)


def verify_totp(secret_b32: str, code: str, window: int = 1, step: int = 30) -> bool:
    clean = (code or "").strip().replace(" ", "")
    if not clean.isdigit() or len(clean) != 6:
        return False
    now = int(time.time())
    for delta in range(-window, window + 1):
        expected = compute_totp(secret_b32, for_time=now + delta * step, step=step)
        if hmac.compare_digest(expected, clean):
            return True
    return False


def _derive_key() -> bytes:
    settings = get_settings()
    raw = (settings.MFA_ENCRYPTION_KEY or "").strip() or settings.JWT_SECRET
    return hashlib.sha256(b"ftw-mfa-secret-v1|" + raw.encode("utf-8")).digest()


def _keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    block = 0
    while len(out) < length:
        out.extend(hmac.new(key, nonce + struct.pack(">I", block), hashlib.sha256).digest())
        block += 1
    return bytes(out[:length])


def encrypt_secret(plaintext: str) -> str:
    key = _derive_key()
    nonce = secrets.token_bytes(16)
    pt = plaintext.encode("utf-8")
    stream = _keystream(key, nonce, len(pt))
    ct = bytes(a ^ b for a, b in zip(pt, stream))
    tag = hmac.new(key, b"mac|" + nonce + ct, hashlib.sha256).digest()
    return f"v1${base64.b64encode(nonce).decode()}${base64.b64encode(ct).decode()}${base64.b64encode(tag).decode()}"


def decrypt_secret(encoded: str) -> str:
    version, nonce_b64, ct_b64, tag_b64 = encoded.split("$", 3)
    if version != "v1":
        raise ValueError("Unsupported MFA secret envelope version.")
    key = _derive_key()
    nonce = base64.b64decode(nonce_b64)
    ct = base64.b64decode(ct_b64)
    tag = base64.b64decode(tag_b64)
    expected_tag = hmac.new(key, b"mac|" + nonce + ct, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise ValueError("MFA secret integrity check failed.")
    stream = _keystream(key, nonce, len(ct))
    return bytes(a ^ b for a, b in zip(ct, stream)).decode("utf-8")
