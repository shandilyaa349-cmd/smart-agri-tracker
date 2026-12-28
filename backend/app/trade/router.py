from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.auth.models import User
from app.catalog.models import ProductListing
from app.core.config import get_settings
from app.core.database import check_db_ready, get_db
from app.core.deps import (
    get_current_user,
    get_user_org_ids,
    record_audit,
    require_admin,
    require_moderator,
    require_org_membership,
)
from app.core.errors import bad_request, conflict, forbidden, not_found
from app.core.rate_limit import auth_rate_limiter
from app.core.types import utcnow
from app.farms.models import CropLot
from app.fpo.models import PooledLot
from app.orders.models import Order
from app.rfq.models import BuyerRFQ
from app.trade.models import (
    CollectionEvent,
    Dispute,
    Notification,
    OfficialSource,
    PartnerJob,
    QualityInspection,
    SampleRequest,
    SavedSearch,
    SavedSupplier,
    SettlementRecord,
    ShipmentMilestone,
    VerificationCheck,
)
from app.trade.schemas import (
    CollectionCreate,
    CollectionOut,
    DisputeCreate,
    DisputeOut,
    DisputeUpdate,
    InspectionCreate,
    InspectionOut,
    IntegrationStatusOut,
    NotificationOut,
    PartnerJobCreate,
    PartnerJobOut,
    SampleCreate,
    SampleOut,
    SampleUpdate,
    SavedSearchCreate,
    SavedSearchOut,
    SavedSupplierCreate,
    SavedSupplierOut,
    SettlementCreate,
    SettlementOut,
    ShipmentCreate,
    ShipmentOut,
    SourceCreate,
    SourceOut,
    SupplierListResponse,
    SupplierPublicOut,
    VerificationCreate,
    VerificationOut,
)

router = APIRouter(prefix="/api/v1", tags=["trade"])


def _assert_order_party(db: Session, user: User, order_id: str) -> Order:
    order = db.get(Order, order_id)
    if order is None:
        raise not_found("Order not found.")
    if user.is_admin or user.is_moderator:
        return order
    org_ids = set(get_user_org_ids(db, user.id))
    if order.buyer_organization_id in org_ids or order.seller_organization_id in org_ids:
        return order
    raise forbidden("You are not a party to this order.")


# --- Public supplier/FPO directory (no private farmer PII) ---
@router.get("/suppliers", response_model=SupplierListResponse)
def list_public_suppliers(
    q: str | None = None,
    org_type: str | None = None,
    country_code: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    listing_counts = (
        select(
            ProductListing.seller_organization_id.label("org_id"),
            func.count(ProductListing.id).label("cnt"),
        )
        .where(
            ProductListing.moderation_status == "approved",
            ProductListing.status == "published",
        )
        .group_by(ProductListing.seller_organization_id)
        .subquery()
    )
    stmt = (
        select(Organization, func.coalesce(listing_counts.c.cnt, 0))
        .outerjoin(listing_counts, listing_counts.c.org_id == Organization.id)
        .where(Organization.org_type.in_(["farm", "fpo", "exporter"]))
    )
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Organization.name.ilike(pattern),
                Organization.state_region.ilike(pattern),
                Organization.district.ilike(pattern),
            )
        )
    if org_type:
        stmt = stmt.where(Organization.org_type == org_type.strip().lower())
    if country_code:
        stmt = stmt.where(Organization.country_code == country_code.upper())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(stmt.order_by(Organization.name.asc()).limit(limit).offset(offset)).all()
    return SupplierListResponse(
        items=[
            SupplierPublicOut(
                id=org.id,
                name=org.name,
                org_type=org.org_type,
                country_code=org.country_code,
                state_region=org.state_region,
                verification_status=org.verification_status,
                listing_count=int(cnt),
                is_synthetic=org.is_synthetic,
            )
            for org, cnt in rows
        ],
        total=int(total),
        limit=limit,
        offset=offset,
    )


# --- Sample Requests ---
@router.get("/samples", response_model=list[SampleOut])
def list_samples(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(SampleRequest)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(
            or_(
                SampleRequest.buyer_organization_id.in_(org_ids),
                SampleRequest.seller_organization_id.in_(org_ids),
            )
        )
    rows = db.scalars(stmt.order_by(SampleRequest.created_at.desc())).all()
    return [
        SampleOut(
            id=r.id,
            rfq_id=r.rfq_id,
            listing_id=r.listing_id,
            buyer_organization_id=r.buyer_organization_id,
            seller_organization_id=r.seller_organization_id,
            quantity=r.quantity,
            unit=r.unit,
            status=r.status,
            notes=r.notes,
            is_synthetic=r.is_synthetic,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.post("/samples", response_model=SampleOut, status_code=status.HTTP_201_CREATED)
def create_sample(
    payload: SampleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(db, current_user, payload.buyer_organization_id)
    if db.get(Organization, payload.seller_organization_id) is None:
        raise not_found("Seller organization not found.")
    if payload.rfq_id is not None:
        rfq = db.get(BuyerRFQ, payload.rfq_id)
        if rfq is None:
            raise not_found("Referenced RFQ not found.")
        if rfq.buyer_organization_id != payload.buyer_organization_id:
            raise forbidden("Referenced RFQ does not belong to buyer organization.")
    if payload.listing_id is not None:
        listing = db.get(ProductListing, payload.listing_id)
        if listing is None:
            raise not_found("Referenced listing not found.")
        if listing.seller_organization_id != payload.seller_organization_id:
            raise forbidden("Referenced listing does not belong to seller organization.")
    sample = SampleRequest(
        rfq_id=payload.rfq_id,
        listing_id=payload.listing_id,
        buyer_organization_id=payload.buyer_organization_id,
        seller_organization_id=payload.seller_organization_id,
        requested_by_user_id=current_user.id,
        quantity=payload.quantity,
        unit=payload.unit,
        status="requested",
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(sample)
    db.commit()
    db.refresh(sample)
    return SampleOut(
        id=sample.id,
        rfq_id=sample.rfq_id,
        listing_id=sample.listing_id,
        buyer_organization_id=sample.buyer_organization_id,
        seller_organization_id=sample.seller_organization_id,
        quantity=sample.quantity,
        unit=sample.unit,
        status=sample.status,
        notes=sample.notes,
        is_synthetic=sample.is_synthetic,
        created_at=sample.created_at,
        updated_at=sample.updated_at,
    )


@router.patch("/samples/{sample_id}", response_model=SampleOut)
def update_sample(
    sample_id: str,
    payload: SampleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sample = db.get(SampleRequest, sample_id)
    if sample is None:
        raise not_found("Sample request not found.")
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = set(get_user_org_ids(db, current_user.id))
        if sample.buyer_organization_id not in org_ids and sample.seller_organization_id not in org_ids:
            raise forbidden("You do not have access to this sample request.")
    sample.status = payload.status
    if payload.notes is not None:
        sample.notes = payload.notes.strip()
    db.commit()
    db.refresh(sample)
    return SampleOut(
        id=sample.id,
        rfq_id=sample.rfq_id,
        listing_id=sample.listing_id,
        buyer_organization_id=sample.buyer_organization_id,
        seller_organization_id=sample.seller_organization_id,
        quantity=sample.quantity,
        unit=sample.unit,
        status=sample.status,
        notes=sample.notes,
        is_synthetic=sample.is_synthetic,
        created_at=sample.created_at,
        updated_at=sample.updated_at,
    )


# --- Verification Checks (never implies fake government endorsement) ---
@router.get("/verifications", response_model=list[VerificationOut])
def list_verifications(
    entity_type: str | None = None,
    entity_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(VerificationCheck)
    if entity_type:
        stmt = stmt.where(VerificationCheck.entity_type == entity_type)
    if entity_id:
        stmt = stmt.where(VerificationCheck.entity_id == entity_id)
    rows = db.scalars(stmt.order_by(VerificationCheck.checked_at.desc())).all()
    return [
        VerificationOut(
            id=v.id,
            entity_type=v.entity_type,
            entity_id=v.entity_id,
            check_type=v.check_type,
            source_name=v.source_name,
            source_url=v.source_url,
            scope=v.scope,
            outcome=v.outcome,
            checked_at=v.checked_at,
            expires_at=v.expires_at,
            is_official_government_endorsement=False,
            notes=v.notes,
            is_synthetic=v.is_synthetic,
            created_at=v.created_at,
        )
        for v in rows
    ]


@router.post("/verifications", response_model=VerificationOut, status_code=status.HTTP_201_CREATED)
def create_verification(
    payload: VerificationCreate,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    check = VerificationCheck(
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        check_type=payload.check_type.strip(),
        source_name=payload.source_name.strip(),
        source_url=payload.source_url,
        scope=payload.scope.strip(),
        outcome=payload.outcome,
        checked_at=payload.checked_at or utcnow(),
        expires_at=payload.expires_at,
        recorded_by_user_id=moderator.id,
        is_official_government_endorsement=False,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(check)
    record_audit(
        db,
        actor_user_id=moderator.id,
        action="verification.recorded",
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        summary=f"{payload.check_type} -> {payload.outcome} ({payload.source_name})",
    )
    db.commit()
    db.refresh(check)
    return VerificationOut(
        id=check.id,
        entity_type=check.entity_type,
        entity_id=check.entity_id,
        check_type=check.check_type,
        source_name=check.source_name,
        source_url=check.source_url,
        scope=check.scope,
        outcome=check.outcome,
        checked_at=check.checked_at,
        expires_at=check.expires_at,
        is_official_government_endorsement=False,
        notes=check.notes,
        is_synthetic=check.is_synthetic,
        created_at=check.created_at,
    )


# --- Shipments (manual milestones only) ---
@router.get("/shipments", response_model=list[ShipmentOut])
def list_shipments(
    order_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if order_id:
        _assert_order_party(db, current_user, order_id)
        rows = db.scalars(
            select(ShipmentMilestone)
            .where(ShipmentMilestone.order_id == order_id)
            .order_by(ShipmentMilestone.event_time.asc())
        ).all()
    elif current_user.is_admin or current_user.is_moderator:
        rows = db.scalars(
            select(ShipmentMilestone).order_by(ShipmentMilestone.event_time.desc())
        ).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        order_ids = list(
            db.scalars(
                select(Order.id).where(
                    or_(
                        Order.buyer_organization_id.in_(org_ids),
                        Order.seller_organization_id.in_(org_ids),
                    )
                )
            ).all()
        )
        if not order_ids:
            return []
        rows = db.scalars(
            select(ShipmentMilestone)
            .where(ShipmentMilestone.order_id.in_(order_ids))
            .order_by(ShipmentMilestone.event_time.desc())
        ).all()
    return [
        ShipmentOut(
            id=s.id,
            order_id=s.order_id,
            milestone=s.milestone,
            location=s.location,
            event_time=s.event_time,
            carrier_note=s.carrier_note,
            source="manual_record",
            is_verified_live=False,
            created_at=s.created_at,
        )
        for s in rows
    ]


@router.post("/shipments", response_model=ShipmentOut, status_code=status.HTTP_201_CREATED)
def create_shipment_milestone(
    payload: ShipmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _assert_order_party(db, current_user, payload.order_id)
    ms = ShipmentMilestone(
        order_id=payload.order_id,
        recorded_by_user_id=current_user.id,
        milestone=payload.milestone.strip(),
        location=payload.location.strip() if payload.location else None,
        event_time=payload.event_time or utcnow(),
        carrier_note=payload.carrier_note.strip() if payload.carrier_note else None,
        source="manual_record",
        is_verified_live=False,
    )
    db.add(ms)
    db.commit()
    db.refresh(ms)
    return ShipmentOut(
        id=ms.id,
        order_id=ms.order_id,
        milestone=ms.milestone,
        location=ms.location,
        event_time=ms.event_time,
        carrier_note=ms.carrier_note,
        source="manual_record",
        is_verified_live=False,
        created_at=ms.created_at,
    )


# --- Disputes ---
@router.get("/disputes", response_model=list[DisputeOut])
def list_disputes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_admin or current_user.is_moderator:
        rows = db.scalars(select(Dispute).order_by(Dispute.created_at.desc())).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        order_ids = list(
            db.scalars(
                select(Order.id).where(
                    or_(
                        Order.buyer_organization_id.in_(org_ids),
                        Order.seller_organization_id.in_(org_ids),
                    )
                )
            ).all()
        )
        if not order_ids:
            return []
        rows = db.scalars(
            select(Dispute)
            .where(Dispute.order_id.in_(order_ids))
            .order_by(Dispute.created_at.desc())
        ).all()
    return [
        DisputeOut(
            id=d.id,
            order_id=d.order_id,
            opened_by_user_id=d.opened_by_user_id,
            reason=d.reason,
            description=d.description,
            status=d.status,
            resolution_notes=d.resolution_notes,
            created_at=d.created_at,
            updated_at=d.updated_at,
        )
        for d in rows
    ]


@router.post("/disputes", response_model=DisputeOut, status_code=status.HTTP_201_CREATED)
def create_dispute(
    payload: DisputeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _assert_order_party(db, current_user, payload.order_id)
    dispute = Dispute(
        order_id=payload.order_id,
        opened_by_user_id=current_user.id,
        reason=payload.reason.strip(),
        description=payload.description.strip(),
        status="open",
    )
    db.add(dispute)
    db.flush()
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="dispute.opened",
        entity_type="dispute",
        entity_id=dispute.id,
        summary=payload.reason.strip(),
    )
    db.commit()
    db.refresh(dispute)
    return DisputeOut(
        id=dispute.id,
        order_id=dispute.order_id,
        opened_by_user_id=dispute.opened_by_user_id,
        reason=dispute.reason,
        description=dispute.description,
        status=dispute.status,
        resolution_notes=dispute.resolution_notes,
        created_at=dispute.created_at,
        updated_at=dispute.updated_at,
    )


@router.patch("/disputes/{dispute_id}", response_model=DisputeOut)
def update_dispute(
    dispute_id: str,
    payload: DisputeUpdate,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    dispute = db.get(Dispute, dispute_id)
    if dispute is None:
        raise not_found("Dispute not found.")
    dispute.status = payload.status
    if payload.resolution_notes is not None:
        dispute.resolution_notes = payload.resolution_notes.strip()
    if payload.status in ("resolved", "closed"):
        dispute.resolved_by_user_id = moderator.id
    record_audit(
        db,
        actor_user_id=moderator.id,
        action=f"dispute.{payload.status}",
        entity_type="dispute",
        entity_id=dispute.id,
        summary=payload.resolution_notes,
    )
    db.commit()
    db.refresh(dispute)
    return DisputeOut(
        id=dispute.id,
        order_id=dispute.order_id,
        opened_by_user_id=dispute.opened_by_user_id,
        reason=dispute.reason,
        description=dispute.description,
        status=dispute.status,
        resolution_notes=dispute.resolution_notes,
        created_at=dispute.created_at,
        updated_at=dispute.updated_at,
    )


# --- Notifications ---
@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(100)
    ).all()
    return [
        NotificationOut(
            id=n.id,
            title=n.title,
            body=n.body,
            category=n.category,
            entity_type=n.entity_type,
            entity_id=n.entity_id,
            is_read=n.is_read,
            read_at=n.read_at,
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.get(Notification, notification_id)
    if note is None or note.user_id != current_user.id:
        raise not_found("Notification not found.")
    if not note.is_read:
        note.is_read = True
        note.read_at = utcnow()
        db.commit()
        db.refresh(note)
    return NotificationOut(
        id=note.id,
        title=note.title,
        body=note.body,
        category=note.category,
        entity_type=note.entity_type,
        entity_id=note.entity_id,
        is_read=note.is_read,
        read_at=note.read_at,
        created_at=note.created_at,
    )


# --- Official Source Registry (public read, mod/admin write) ---
@router.get("/sources", response_model=list[SourceOut])
def list_sources(category: str | None = None, db: Session = Depends(get_db)):
    stmt = select(OfficialSource).order_by(OfficialSource.name.asc())
    if category:
        stmt = stmt.where(OfficialSource.category == category.strip().lower())
    rows = db.scalars(stmt).all()
    return [
        SourceOut(
            id=s.id,
            code=s.code,
            name=s.name,
            url=s.url,
            category=s.category,
            country_scope=s.country_scope,
            description=s.description,
            last_reviewed_at=s.last_reviewed_at,
            created_at=s.created_at,
        )
        for s in rows
    ]


@router.post("/sources", response_model=SourceOut, status_code=status.HTTP_201_CREATED)
def create_source(
    payload: SourceCreate,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().lower()
    if db.scalar(select(OfficialSource).where(OfficialSource.code == code)) is not None:
        raise conflict("A source with this code already exists.")
    src = OfficialSource(
        code=code,
        name=payload.name.strip(),
        url=payload.url.strip(),
        category=payload.category.strip().lower(),
        country_scope=payload.country_scope.strip().upper(),
        description=payload.description.strip(),
        last_reviewed_at=payload.last_reviewed_at or utcnow(),
    )
    db.add(src)
    record_audit(
        db,
        actor_user_id=moderator.id,
        action="source.created",
        entity_type="official_source",
        entity_id=code,
        summary=payload.name.strip(),
    )
    db.commit()
    db.refresh(src)
    return SourceOut(
        id=src.id,
        code=src.code,
        name=src.name,
        url=src.url,
        category=src.category,
        country_scope=src.country_scope,
        description=src.description,
        last_reviewed_at=src.last_reviewed_at,
        created_at=src.created_at,
    )


# --- Collections & Inspections ---
@router.get("/collections", response_model=list[CollectionOut])
def list_collections(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(CollectionEvent)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(CollectionEvent.organization_id.in_(org_ids))
    rows = db.scalars(stmt.order_by(CollectionEvent.collected_at.desc())).all()
    return [
        CollectionOut(
            id=c.id,
            organization_id=c.organization_id,
            lot_id=c.lot_id,
            pooled_lot_id=c.pooled_lot_id,
            center_name=c.center_name,
            measured_weight=c.measured_weight,
            unit=c.unit,
            moisture_pct=c.moisture_pct,
            crate_count=c.crate_count,
            collected_at=c.collected_at,
            notes=c.notes,
            is_synthetic=c.is_synthetic,
            created_at=c.created_at,
        )
        for c in rows
    ]


@router.post("/collections", response_model=CollectionOut, status_code=status.HTTP_201_CREATED)
def create_collection(
    payload: CollectionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db, current_user, payload.organization_id, allowed_roles={"farmer", "fpo_manager", "exporter"}
    )
    if payload.lot_id:
        lot = db.get(CropLot, payload.lot_id)
        if lot is None or lot.organization_id != payload.organization_id:
            raise bad_request("Referenced crop lot does not belong to this organization.")
    if payload.pooled_lot_id:
        pool = db.get(PooledLot, payload.pooled_lot_id)
        if pool is None or pool.organization_id != payload.organization_id:
            raise bad_request("Referenced pooled lot does not belong to this organization.")
    ev = CollectionEvent(
        organization_id=payload.organization_id,
        lot_id=payload.lot_id,
        pooled_lot_id=payload.pooled_lot_id,
        recorded_by_user_id=current_user.id,
        center_name=payload.center_name.strip(),
        measured_weight=payload.measured_weight,
        unit=payload.unit,
        moisture_pct=payload.moisture_pct,
        crate_count=payload.crate_count,
        collected_at=payload.collected_at or utcnow(),
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return CollectionOut(
        id=ev.id,
        organization_id=ev.organization_id,
        lot_id=ev.lot_id,
        pooled_lot_id=ev.pooled_lot_id,
        center_name=ev.center_name,
        measured_weight=ev.measured_weight,
        unit=ev.unit,
        moisture_pct=ev.moisture_pct,
        crate_count=ev.crate_count,
        collected_at=ev.collected_at,
        notes=ev.notes,
        is_synthetic=ev.is_synthetic,
        created_at=ev.created_at,
    )


@router.get("/inspections", response_model=list[InspectionOut])
def list_inspections(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(QualityInspection)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(QualityInspection.organization_id.in_(org_ids))
    rows = db.scalars(stmt.order_by(QualityInspection.inspected_at.desc())).all()
    return [
        InspectionOut(
            id=i.id,
            organization_id=i.organization_id,
            lot_id=i.lot_id,
            pooled_lot_id=i.pooled_lot_id,
            collection_id=i.collection_id,
            inspector_name=i.inspector_name,
            grade_assigned=i.grade_assigned,
            passed=i.passed,
            defect_notes=i.defect_notes,
            inspected_at=i.inspected_at,
            is_synthetic=i.is_synthetic,
            created_at=i.created_at,
        )
        for i in rows
    ]


@router.post("/inspections", response_model=InspectionOut, status_code=status.HTTP_201_CREATED)
def create_inspection(
    payload: InspectionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db, current_user, payload.organization_id, allowed_roles={"farmer", "fpo_manager", "exporter"}
    )
    if payload.lot_id is not None:
        lot = db.get(CropLot, payload.lot_id)
        if lot is None:
            raise not_found("Referenced crop lot not found.")
        if lot.organization_id != payload.organization_id:
            raise forbidden("Referenced crop lot does not belong to this organization.")
    if payload.pooled_lot_id is not None:
        pool = db.get(PooledLot, payload.pooled_lot_id)
        if pool is None:
            raise not_found("Referenced pooled lot not found.")
        if pool.organization_id != payload.organization_id:
            raise forbidden("Referenced pooled lot does not belong to this organization.")
    if payload.collection_id is not None:
        coll = db.get(CollectionEvent, payload.collection_id)
        if coll is None:
            raise not_found("Referenced collection event not found.")
        if coll.organization_id != payload.organization_id:
            raise forbidden("Referenced collection event does not belong to this organization.")
    insp = QualityInspection(
        organization_id=payload.organization_id,
        lot_id=payload.lot_id,
        pooled_lot_id=payload.pooled_lot_id,
        collection_id=payload.collection_id,
        recorded_by_user_id=current_user.id,
        inspector_name=payload.inspector_name.strip(),
        grade_assigned=payload.grade_assigned.strip(),
        passed=payload.passed,
        defect_notes=payload.defect_notes.strip() if payload.defect_notes else None,
        inspected_at=payload.inspected_at or utcnow(),
    )
    db.add(insp)
    db.commit()
    db.refresh(insp)
    return InspectionOut(
        id=insp.id,
        organization_id=insp.organization_id,
        lot_id=insp.lot_id,
        pooled_lot_id=insp.pooled_lot_id,
        collection_id=insp.collection_id,
        inspector_name=insp.inspector_name,
        grade_assigned=insp.grade_assigned,
        passed=insp.passed,
        defect_notes=insp.defect_notes,
        inspected_at=insp.inspected_at,
        is_synthetic=insp.is_synthetic,
        created_at=insp.created_at,
    )


# --- Service Partner Jobs ---
@router.get("/partners/jobs", response_model=list[PartnerJobOut])
def list_partner_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(PartnerJob)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(PartnerJob.organization_id.in_(org_ids))
    rows = db.scalars(stmt.order_by(PartnerJob.created_at.desc())).all()
    return [
        PartnerJobOut(
            id=j.id,
            organization_id=j.organization_id,
            order_id=j.order_id,
            job_type=j.job_type,
            provider_name=j.provider_name,
            status=j.status,
            scheduled_date=j.scheduled_date,
            notes=j.notes,
            is_synthetic=j.is_synthetic,
            created_at=j.created_at,
            updated_at=j.updated_at,
        )
        for j in rows
    ]


@router.post("/partners/jobs", response_model=PartnerJobOut, status_code=status.HTTP_201_CREATED)
def create_partner_job(
    payload: PartnerJobCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(db, current_user, payload.organization_id)
    if payload.order_id:
        _assert_order_party(db, current_user, payload.order_id)
    job = PartnerJob(
        organization_id=payload.organization_id,
        order_id=payload.order_id,
        created_by_user_id=current_user.id,
        job_type=payload.job_type,
        provider_name=payload.provider_name.strip(),
        status=payload.status,
        scheduled_date=payload.scheduled_date,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return PartnerJobOut(
        id=job.id,
        organization_id=job.organization_id,
        order_id=job.order_id,
        job_type=job.job_type,
        provider_name=job.provider_name,
        status=job.status,
        scheduled_date=job.scheduled_date,
        notes=job.notes,
        is_synthetic=job.is_synthetic,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


# --- Order Settlements (manual farmer reconciliation only; is_escrow=False) ---
@router.get("/orders/{order_id}/settlements", response_model=list[SettlementOut])
def list_order_settlements(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = _assert_order_party(db, current_user, order_id)
    rows = db.scalars(
        select(SettlementRecord)
        .where(SettlementRecord.order_id == order.id)
        .order_by(SettlementRecord.created_at.asc())
    ).all()
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = set(get_user_org_ids(db, current_user.id))
        # Seller org sees all member settlements; buyer org only sees settlements if party
        if order.seller_organization_id not in org_ids and order.buyer_organization_id not in org_ids:
            raise forbidden("Not authorized to view settlements.")
    return [
        SettlementOut(
            id=s.id,
            order_id=s.order_id,
            recipient_organization_id=s.recipient_organization_id,
            accepted_quantity=s.accepted_quantity,
            unit=s.unit,
            agreed_rate=s.agreed_rate,
            gross_amount=s.gross_amount,
            disclosed_deductions=s.disclosed_deductions,
            net_amount=s.net_amount,
            currency_code=s.currency_code,
            payment_status=s.payment_status,
            is_escrow=False,
            notes=s.notes,
            is_synthetic=s.is_synthetic,
            created_at=s.created_at,
        )
        for s in rows
    ]


@router.post(
    "/orders/{order_id}/settlements",
    response_model=SettlementOut,
    status_code=status.HTTP_201_CREATED,
)
def create_order_settlement(
    order_id: str,
    payload: SettlementCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = _assert_order_party(db, current_user, order_id)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = set(get_user_org_ids(db, current_user.id))
        if order.seller_organization_id not in org_ids:
            raise forbidden(
                "Only the seller/FPO organization or a moderator may record farmer settlements."
            )
    if db.get(Organization, payload.recipient_organization_id) is None:
        raise not_found("Recipient organization not found.")
    gross = (payload.accepted_quantity * payload.agreed_rate).quantize(Decimal("0.0001"))
    net = gross - payload.disclosed_deductions
    if net < 0:
        raise bad_request("Disclosed deductions cannot exceed gross amount.")
    rec = SettlementRecord(
        order_id=order.id,
        recipient_organization_id=payload.recipient_organization_id,
        recorded_by_user_id=current_user.id,
        accepted_quantity=payload.accepted_quantity,
        unit=payload.unit,
        agreed_rate=payload.agreed_rate,
        gross_amount=gross,
        disclosed_deductions=payload.disclosed_deductions,
        net_amount=net,
        currency_code=payload.currency_code.upper(),
        payment_status=payload.payment_status,
        is_escrow=False,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return SettlementOut(
        id=rec.id,
        order_id=rec.order_id,
        recipient_organization_id=rec.recipient_organization_id,
        accepted_quantity=rec.accepted_quantity,
        unit=rec.unit,
        agreed_rate=rec.agreed_rate,
        gross_amount=rec.gross_amount,
        disclosed_deductions=rec.disclosed_deductions,
        net_amount=rec.net_amount,
        currency_code=rec.currency_code,
        payment_status=rec.payment_status,
        is_escrow=False,
        notes=rec.notes,
        is_synthetic=rec.is_synthetic,
        created_at=rec.created_at,
    )


# --- Saved Suppliers (user-scoped) ---
@router.get("/saved-suppliers", response_model=list[SavedSupplierOut])
def list_saved_suppliers(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(SavedSupplier, Organization)
        .join(Organization, Organization.id == SavedSupplier.supplier_organization_id)
        .where(SavedSupplier.user_id == current_user.id)
        .order_by(SavedSupplier.created_at.desc())
    ).all()
    return [
        SavedSupplierOut(
            id=s.id,
            supplier_organization_id=s.supplier_organization_id,
            supplier_name=org.name,
            country_code=org.country_code,
            org_type=org.org_type,
            notes=s.notes,
            created_at=s.created_at,
        )
        for s, org in rows
    ]


@router.post("/saved-suppliers", response_model=SavedSupplierOut, status_code=status.HTTP_201_CREATED)
def save_supplier(
    payload: SavedSupplierCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.get(Organization, payload.supplier_organization_id)
    if org is None:
        raise not_found("Supplier organization not found.")
    existing = db.scalar(
        select(SavedSupplier).where(
            SavedSupplier.user_id == current_user.id,
            SavedSupplier.supplier_organization_id == org.id,
        )
    )
    if existing is not None:
        return SavedSupplierOut(
            id=existing.id,
            supplier_organization_id=org.id,
            supplier_name=org.name,
            country_code=org.country_code,
            org_type=org.org_type,
            notes=existing.notes,
            created_at=existing.created_at,
        )
    row = SavedSupplier(
        user_id=current_user.id,
        supplier_organization_id=org.id,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return SavedSupplierOut(
        id=row.id,
        supplier_organization_id=org.id,
        supplier_name=org.name,
        country_code=org.country_code,
        org_type=org.org_type,
        notes=row.notes,
        created_at=row.created_at,
    )


@router.delete("/saved-suppliers/{saved_id}", status_code=status.HTTP_200_OK)
def remove_saved_supplier(
    saved_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.get(SavedSupplier, saved_id)
    if row is None or row.user_id != current_user.id:
        raise not_found("Saved supplier not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": saved_id}


# --- Saved Searches & Trade Alert Preferences (user-scoped) ---
@router.get("/saved-searches", response_model=list[SavedSearchOut])
def list_saved_searches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(SavedSearch)
        .where(SavedSearch.user_id == current_user.id)
        .order_by(SavedSearch.created_at.desc())
    ).all()
    return [
        SavedSearchOut(
            id=r.id,
            name=r.name,
            query=r.query,
            category_slug=r.category_slug,
            grade=r.grade,
            origin_country=r.origin_country,
            destination_country=r.destination_country,
            max_price=r.max_price,
            currency_code=r.currency_code,
            alert_enabled=r.alert_enabled,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/saved-searches", response_model=SavedSearchOut, status_code=status.HTTP_201_CREATED)
def create_saved_search(
    payload: SavedSearchCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SavedSearch(
        user_id=current_user.id,
        name=payload.name.strip(),
        query=payload.query.strip() if payload.query else None,
        category_slug=payload.category_slug.strip().lower() if payload.category_slug else None,
        grade=payload.grade.strip() if payload.grade else None,
        origin_country=payload.origin_country.upper() if payload.origin_country else None,
        destination_country=payload.destination_country.upper() if payload.destination_country else None,
        max_price=payload.max_price,
        currency_code=payload.currency_code.upper() if payload.currency_code else None,
        alert_enabled=payload.alert_enabled,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return SavedSearchOut(
        id=row.id,
        name=row.name,
        query=row.query,
        category_slug=row.category_slug,
        grade=row.grade,
        origin_country=row.origin_country,
        destination_country=row.destination_country,
        max_price=row.max_price,
        currency_code=row.currency_code,
        alert_enabled=row.alert_enabled,
        created_at=row.created_at,
    )


@router.delete("/saved-searches/{search_id}", status_code=status.HTTP_200_OK)
def delete_saved_search(
    search_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.get(SavedSearch, search_id)
    if row is None or row.user_id != current_user.id:
        raise not_found("Saved search not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": search_id}


# --- Honest Live Integration Status (admin-only) ---
def build_integration_status() -> IntegrationStatusOut:
    settings = get_settings()
    db_ok, db_detail = check_db_ready()
    rl_backend = auth_rate_limiter.active_backend()
    return IntegrationStatusOut(
        email={
            "adapter": "smtp" if settings.smtp_configured else "local_dev_no_smtp",
            "live": settings.smtp_configured,
            "note": (
                f"SMTP configured ({settings.SMTP_HOST}:{settings.SMTP_PORT})."
                if settings.smtp_configured
                else "No SMTP server configured; local_dev_no_smtp adapter active."
            ),
        },
        storage={
            "adapter": "s3" if settings.s3_configured else "local",
            "live": True,
            "max_upload_bytes": settings.MAX_UPLOAD_BYTES,
            "note": (
                f"S3-compatible bucket '{settings.S3_BUCKET}' configured."
                if settings.s3_configured
                else "Private local filesystem storage active (outside public web root)."
            ),
        },
        rate_limit={
            "adapter": rl_backend,
            "live": settings.RATE_LIMIT_ENABLED,
            "auth_per_minute": settings.RATE_LIMIT_AUTH_PER_MINUTE,
            "note": (
                "Shared Redis atomic rate limiter active."
                if rl_backend == "redis"
                else "Single-process in-memory sliding-window fallback active."
            ),
        },
        ai={
            "adapter": "deterministic-local",
            "live": True,
            "paid_api_required": False,
            "note": "All 8 modules run locally with rule-based logic and prompt-injection warnings.",
        },
        payments={
            "adapter": "disabled_no_escrow",
            "live": False,
            "is_escrow": False,
            "note": "Facilitator model only: manual reconciliation records, no payment custody or escrow.",
        },
        database={
            "adapter": db_detail if db_ok else "error",
            "live": db_ok,
            "env": settings.APP_ENV,
        },
    )


@router.get("/integration-status", response_model=IntegrationStatusOut)
def get_integration_status(_admin: User = Depends(require_admin)):
    return build_integration_status()
