"""Private binary document storage (local filesystem or S3-compatible).

Enforces extension allowlist, strict magic-byte validation, size caps,
SHA-256 checksums, and random UUID storage keys (zero path traversal).
"""
from __future__ import annotations

import hashlib
import os
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, status

from app.core.config import get_settings

ALLOWED_TYPES: dict[str, tuple[str, ...]] = {
    ".pdf": ("application/pdf",),
    ".jpg": ("image/jpeg",),
    ".jpeg": ("image/jpeg",),
    ".png": ("image/png",),
    ".webp": ("image/webp",),
}


@dataclass(frozen=True)
class StoredObject:
    storage_key: str
    size_bytes: int
    sha256: str
    content_type: str
    backend: str


def _validate_magic_bytes(ext: str, data: bytes) -> str:
    if ext == ".pdf":
        if not data.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content does not match PDF signature (%PDF-).",
            )
        return "application/pdf"
    if ext in (".jpg", ".jpeg"):
        if not data.startswith(b"\xff\xd8\xff"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content does not match JPEG signature.",
            )
        return "image/jpeg"
    if ext == ".png":
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content does not match PNG signature.",
            )
        return "image/png"
    if ext == ".webp":
        if not (len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content does not match WEBP signature.",
            )
        return "image/webp"
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file extension.",
    )


def _local_root() -> Path:
    settings = get_settings()
    base = Path(settings.LOCAL_UPLOAD_DIR)
    if not base.is_absolute():
        backend_root = Path(__file__).resolve().parents[2]
        base = backend_root / base
    base.mkdir(parents=True, exist_ok=True)
    return base.resolve()


def _safe_local_path(storage_key: str) -> Path:
    root = _local_root()
    # Reject any directory traversal attempts
    clean_name = Path(storage_key).name
    if clean_name != storage_key or "/" in storage_key or "\\" in storage_key or ".." in storage_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage key.",
        )
    target = (root / clean_name).resolve()
    if target.parent != root:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage key path.",
        )
    return target


def _s3_client():
    import boto3

    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.S3_ENDPOINT_URL or None,
        region_name=settings.S3_REGION,
        aws_access_key_id=settings.S3_ACCESS_KEY_ID,
        aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
    )


def validate_and_store(filename: str, data: bytes) -> StoredObject:
    settings = get_settings()
    size = len(data)
    if size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_BYTES} bytes.",
        )

    ext = Path(os.path.basename(filename or "")).suffix.lower()
    if ext not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Allowed file types: PDF, JPEG, PNG, WEBP.",
        )

    canonical_mime = _validate_magic_bytes(ext, data)
    sha256_hex = hashlib.sha256(data).hexdigest()
    storage_key = f"{uuid.uuid4().hex}{ext}"

    if settings.s3_configured:
        client = _s3_client()
        client.put_object(
            Bucket=settings.S3_BUCKET,
            Key=storage_key,
            Body=data,
            ContentType=canonical_mime,
            Metadata={"sha256": sha256_hex},
        )
        return StoredObject(
            storage_key=storage_key,
            size_bytes=size,
            sha256=sha256_hex,
            content_type=canonical_mime,
            backend="s3",
        )

    target = _safe_local_path(storage_key)
    target.write_bytes(data)
    return StoredObject(
        storage_key=storage_key,
        size_bytes=size,
        sha256=sha256_hex,
        content_type=canonical_mime,
        backend="local",
    )


def read_stored_bytes(storage_key: str) -> bytes:
    settings = get_settings()
    if settings.s3_configured:
        client = _s3_client()
        resp = client.get_object(Bucket=settings.S3_BUCKET, Key=storage_key)
        return resp["Body"].read()

    target = _safe_local_path(storage_key)
    if not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored file content not found.",
        )
    return target.read_bytes()


def delete_stored_object(storage_key: str | None) -> None:
    if not storage_key:
        return
    settings = get_settings()
    try:
        if settings.s3_configured:
            client = _s3_client()
            client.delete_object(Bucket=settings.S3_BUCKET, Key=storage_key)
        else:
            target = _safe_local_path(storage_key)
            if target.is_file():
                target.unlink()
    except Exception:
        pass
