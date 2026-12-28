from __future__ import annotations

import os
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, Form, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, require_org_membership
from app.core.errors import forbidden, not_found
from app.core.storage import delete_stored_object, read_stored_bytes, validate_and_store
from app.documents.models import DocumentRecord
from app.documents.schemas import DocumentCreate, DocumentOut
from app.farms.models import CropLot
from app.fpo.models import PooledLot
from app.orders.models import Order
from app.rfq.models import BuyerRFQ

router = APIRouter(prefix="/api/v1/documents", tags=["documents"])


def _to_doc_out(d: DocumentRecord) -> DocumentOut:
    return DocumentOut(
        id=d.id,
        organization_id=d.organization_id,
        entity_type=d.entity_type,
        entity_id=d.entity_id,
        doc_type=d.doc_type,
        filename=d.filename,
        mime_type=d.mime_type,
        size_bytes=d.size_bytes,
        storage_key=d.storage_key,
        sha256=d.sha256,
        notes=d.notes,
        verification_status=d.verification_status,
        created_at=d.created_at,
    )


def _assert_entity_accessible_for_org(
    db: Session, org_id: str, entity_type: str, entity_id: str
) -> None:
    if entity_type == "organization":
        if entity_id != org_id:
            raise forbidden("Cannot attach document to another organization.")
        return
    if entity_type == "lot":
        lot = db.get(CropLot, entity_id)
        if lot is None:
            raise not_found("Target crop lot not found.")
        if lot.organization_id != org_id:
            raise forbidden("Target crop lot does not belong to your organization.")
        return
    if entity_type == "pooled_lot":
        pool = db.get(PooledLot, entity_id)
        if pool is None:
            raise not_found("Target pooled lot not found.")
        if pool.organization_id != org_id:
            raise forbidden("Target pooled lot does not belong to your organization.")
        return
    if entity_type == "rfq":
        rfq = db.get(BuyerRFQ, entity_id)
        if rfq is None:
            raise not_found("Target RFQ not found.")
        if rfq.buyer_organization_id != org_id:
            raise forbidden("Target RFQ does not belong to your organization.")
        return
    if entity_type == "order":
        order = db.get(Order, entity_id)
        if order is None:
            raise not_found("Target order not found.")
        if org_id not in (order.buyer_organization_id, order.seller_organization_id):
            raise forbidden("Your organization is not a party to this order.")
        return


def _can_access_doc(db: Session, user: User, doc: DocumentRecord) -> bool:
    if user.is_admin or user.is_moderator:
        return True
    org_ids = set(get_user_org_ids(db, user.id))
    if doc.organization_id in org_ids:
        return True
    if doc.entity_type == "order":
        order = db.get(Order, doc.entity_id)
        if order and (
            order.buyer_organization_id in org_ids or order.seller_organization_id in org_ids
        ):
            return True
    return False


@router.get("", response_model=list[DocumentOut])
def list_documents(
    entity_type: str | None = None,
    entity_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(DocumentRecord)
    if entity_type:
        stmt = stmt.where(DocumentRecord.entity_type == entity_type)
    if entity_id:
        stmt = stmt.where(DocumentRecord.entity_id == entity_id)
    rows = db.scalars(stmt.order_by(DocumentRecord.created_at.desc())).all()
    return [_to_doc_out(d) for d in rows if _can_access_doc(db, current_user, d)]


@router.post("", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def register_document_metadata(
    payload: DocumentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(db, current_user, payload.organization_id)
    _assert_entity_accessible_for_org(
        db, payload.organization_id, payload.entity_type, payload.entity_id
    )
    doc = DocumentRecord(
        organization_id=payload.organization_id,
        uploaded_by_user_id=current_user.id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        doc_type=payload.doc_type.strip(),
        filename=payload.filename.strip(),
        mime_type=payload.mime_type.strip(),
        size_bytes=payload.size_bytes,
        storage_key=payload.storage_key,
        sha256=payload.sha256,
        notes=payload.notes.strip() if payload.notes else None,
        verification_status="unverified_user_upload",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _to_doc_out(doc)


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    organization_id: str = Form(...),
    entity_type: str = Form(...),
    entity_id: str = Form(...),
    doc_type: str = Form(...),
    notes: str | None = Form(default=None),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a private document binary (PDF/JPEG/PNG/WEBP, max 10 MB, magic-byte verified)."""
    require_org_membership(db, current_user, organization_id)
    _assert_entity_accessible_for_org(db, organization_id, entity_type, entity_id)

    data = await file.read()
    safe_display_name = os.path.basename(file.filename or "document")[:255]
    stored = validate_and_store(safe_display_name, data)

    doc = DocumentRecord(
        organization_id=organization_id,
        uploaded_by_user_id=current_user.id,
        entity_type=entity_type,
        entity_id=entity_id,
        doc_type=doc_type.strip()[:80],
        filename=safe_display_name,
        mime_type=stored.content_type,
        size_bytes=stored.size_bytes,
        storage_key=stored.storage_key,
        sha256=stored.sha256,
        notes=notes.strip()[:1000] if notes else None,
        verification_status="unverified_user_upload",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _to_doc_out(doc)


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.get(DocumentRecord, doc_id)
    if doc is None:
        raise not_found("Document record not found.")
    if not _can_access_doc(db, current_user, doc):
        raise forbidden("You do not have access to this document.")
    return _to_doc_out(doc)


@router.get("/{doc_id}/download")
def download_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.get(DocumentRecord, doc_id)
    if doc is None:
        raise not_found("Document record not found.")
    if not _can_access_doc(db, current_user, doc):
        raise forbidden("You do not have access to this document.")
    if not doc.storage_key:
        raise not_found("No binary file is stored for this metadata-only document.")

    raw_bytes = read_stored_bytes(doc.storage_key)
    safe_name = os.path.basename(doc.filename or "document").replace('"', "")
    encoded_name = quote(safe_name)
    return Response(
        content=raw_bytes,
        media_type=doc.mime_type or "application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename=\"{safe_name}\"; filename*=UTF-8''{encoded_name}",
            "X-Content-Type-Options": "nosniff",
            "X-Document-SHA256": doc.sha256 or "",
        },
    )


@router.delete("/{doc_id}", status_code=status.HTTP_200_OK)
def delete_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.get(DocumentRecord, doc_id)
    if doc is None:
        raise not_found("Document record not found.")
    require_org_membership(db, current_user, doc.organization_id, allow_moderator=True)
    storage_key = doc.storage_key
    db.delete(doc)
    db.commit()
    delete_stored_object(storage_key)
    return {"status": "deleted", "id": doc_id}
