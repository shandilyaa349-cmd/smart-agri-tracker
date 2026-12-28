from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

from app.catalog.models import ProductListing
from app.catalog.schemas import ListingOut
from app.moderation.schemas import ReportOut
from app.rfq.schemas import RFQOut

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.admin.models import AuditLog
from app.auth.models import User
from app.core.database import get_db
from app.core.deps import record_audit, require_admin, require_moderator
from app.core.errors import not_found
from app.core.types import utcnow
from app.moderation.models import ContentReport
from app.orders.models import Order
from app.rfq.models import BuyerRFQ

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


class ModerationDecision(BaseModel):
    decision: Literal["approved", "rejected", "suspended"]
    notes: str | None = Field(default=None, max_length=1000)


class ReportDecision(BaseModel):
    status: Literal["reviewing", "resolved", "dismissed"]
    resolution_notes: str | None = Field(default=None, max_length=1000)


class AdminOverview(BaseModel):
    pending_listings: int
    pending_rfqs: int
    open_reports: int
    total_users: int
    total_organizations: int
    total_orders: int


class AuditLogOut(BaseModel):
    id: str
    actor_user_id: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    summary: str | None = None
    created_at: datetime


@router.get("/overview", response_model=AdminOverview)
def admin_overview(
    _mod: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    return AdminOverview(
        pending_listings=int(
            db.scalar(
                select(func.count()).select_from(ProductListing).where(
                    ProductListing.moderation_status == "pending_review"
                )
            )
            or 0
        ),
        pending_rfqs=int(
            db.scalar(
                select(func.count()).select_from(BuyerRFQ).where(
                    BuyerRFQ.moderation_status == "pending_review"
                )
            )
            or 0
        ),
        open_reports=int(
            db.scalar(
                select(func.count()).select_from(ContentReport).where(
                    ContentReport.status.in_(["open", "reviewing"])
                )
            )
            or 0
        ),
        total_users=int(db.scalar(select(func.count()).select_from(User)) or 0),
        total_organizations=int(db.scalar(select(func.count()).select_from(Organization)) or 0),
        total_orders=int(db.scalar(select(func.count()).select_from(Order)) or 0),
    )


@router.get("/listings", response_model=list[ListingOut])
def moderation_listings(
    status_filter: str = Query(default="pending_review", alias="status"),
    _mod: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(ProductListing, Organization.name)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(ProductListing.moderation_status == status_filter)
        .order_by(ProductListing.created_at.asc())
    ).all()
    return [
        ListingOut(
            id=l.id,
            seller_organization_id=l.seller_organization_id,
            seller_name=name,
            lot_id=l.lot_id,
            pooled_lot_id=l.pooled_lot_id,
            title=l.title,
            crop_name=l.crop_name,
            variety=l.variety,
            category_slug=l.category_slug,
            grade=l.grade,
            available_quantity=l.available_quantity,
            min_order_quantity=l.min_order_quantity,
            unit=l.unit,
            price_per_unit=l.price_per_unit,
            currency_code=l.currency_code,
            origin_country=l.origin_country,
            origin_region=l.origin_region,
            packaging=l.packaging,
            description=l.description,
            status=l.status,
            moderation_status=l.moderation_status,
            moderation_notes=l.moderation_notes,
            is_synthetic=l.is_synthetic,
            created_at=l.created_at,
            updated_at=l.updated_at,
        )
        for l, name in rows
    ]


@router.post("/listings/{listing_id}/decision", response_model=ListingOut)
def decide_listing(
    listing_id: str,
    payload: ModerationDecision,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    listing = db.get(ProductListing, listing_id)
    if listing is None:
        raise not_found("Listing not found.")
    listing.moderation_status = payload.decision
    listing.moderation_notes = payload.notes
    record_audit(
        db,
        actor_user_id=moderator.id,
        action=f"listing.{payload.decision}",
        entity_type="listing",
        entity_id=listing.id,
        summary=payload.notes,
    )
    db.commit()
    db.refresh(listing)
    org = db.get(Organization, listing.seller_organization_id)
    return ListingOut(
        id=listing.id,
        seller_organization_id=listing.seller_organization_id,
        seller_name=org.name if org else None,
        lot_id=listing.lot_id,
        pooled_lot_id=listing.pooled_lot_id,
        title=listing.title,
        crop_name=listing.crop_name,
        variety=listing.variety,
        category_slug=listing.category_slug,
        grade=listing.grade,
        available_quantity=listing.available_quantity,
        min_order_quantity=listing.min_order_quantity,
        unit=listing.unit,
        price_per_unit=listing.price_per_unit,
        currency_code=listing.currency_code,
        origin_country=listing.origin_country,
        origin_region=listing.origin_region,
        packaging=listing.packaging,
        description=listing.description,
        status=listing.status,
        moderation_status=listing.moderation_status,
        moderation_notes=listing.moderation_notes,
        is_synthetic=listing.is_synthetic,
        created_at=listing.created_at,
        updated_at=listing.updated_at,
    )


@router.get("/rfqs", response_model=list[RFQOut])
def moderation_rfqs(
    status_filter: str = Query(default="pending_review", alias="status"),
    _mod: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(BuyerRFQ, Organization.name)
        .join(Organization, Organization.id == BuyerRFQ.buyer_organization_id)
        .where(BuyerRFQ.moderation_status == status_filter)
        .order_by(BuyerRFQ.created_at.asc())
    ).all()
    return [
        RFQOut(
            id=r.id,
            buyer_organization_id=r.buyer_organization_id,
            buyer_name=name,
            title=r.title,
            crop_name=r.crop_name,
            category_slug=r.category_slug,
            variety=r.variety,
            grade_required=r.grade_required,
            quantity_required=r.quantity_required,
            unit=r.unit,
            target_price_per_unit=r.target_price_per_unit,
            currency_code=r.currency_code,
            origin_country_preference=r.origin_country_preference,
            destination_country=r.destination_country,
            delivery_window_start=r.delivery_window_start,
            delivery_window_end=r.delivery_window_end,
            packaging_notes=r.packaging_notes,
            description=r.description,
            status=r.status,
            moderation_status=r.moderation_status,
            moderation_notes=r.moderation_notes,
            is_synthetic=r.is_synthetic,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r, name in rows
    ]


@router.post("/rfqs/{rfq_id}/decision", response_model=RFQOut)
def decide_rfq(
    rfq_id: str,
    payload: ModerationDecision,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    rfq = db.get(BuyerRFQ, rfq_id)
    if rfq is None:
        raise not_found("RFQ not found.")
    rfq.moderation_status = payload.decision
    rfq.moderation_notes = payload.notes
    record_audit(
        db,
        actor_user_id=moderator.id,
        action=f"rfq.{payload.decision}",
        entity_type="rfq",
        entity_id=rfq.id,
        summary=payload.notes,
    )
    db.commit()
    db.refresh(rfq)
    org = db.get(Organization, rfq.buyer_organization_id)
    return RFQOut(
        id=rfq.id,
        buyer_organization_id=rfq.buyer_organization_id,
        buyer_name=org.name if org else None,
        title=rfq.title,
        crop_name=rfq.crop_name,
        category_slug=rfq.category_slug,
        variety=rfq.variety,
        grade_required=rfq.grade_required,
        quantity_required=rfq.quantity_required,
        unit=rfq.unit,
        target_price_per_unit=rfq.target_price_per_unit,
        currency_code=rfq.currency_code,
        origin_country_preference=rfq.origin_country_preference,
        destination_country=rfq.destination_country,
        delivery_window_start=rfq.delivery_window_start,
        delivery_window_end=rfq.delivery_window_end,
        packaging_notes=rfq.packaging_notes,
        description=rfq.description,
        status=rfq.status,
        moderation_status=rfq.moderation_status,
        moderation_notes=rfq.moderation_notes,
        is_synthetic=rfq.is_synthetic,
        created_at=rfq.created_at,
        updated_at=rfq.updated_at,
    )


@router.get("/reports", response_model=list[ReportOut])
def moderation_reports(
    status_filter: str = Query(default="open", alias="status"),
    _mod: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(ContentReport)
        .where(ContentReport.status == status_filter)
        .order_by(ContentReport.created_at.asc())
    ).all()
    return [
        ReportOut(
            id=r.id,
            reporter_user_id=r.reporter_user_id,
            target_type=r.target_type,
            target_id=r.target_id,
            reason=r.reason,
            details=r.details,
            status=r.status,
            resolution_notes=r.resolution_notes,
            resolved_at=r.resolved_at,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/reports/{report_id}/decision", response_model=ReportOut)
def decide_report(
    report_id: str,
    payload: ReportDecision,
    moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
):
    report = db.get(ContentReport, report_id)
    if report is None:
        raise not_found("Report not found.")
    report.status = payload.status
    report.reviewed_by_user_id = moderator.id
    report.resolution_notes = payload.resolution_notes
    if payload.status in ("resolved", "dismissed"):
        report.resolved_at = utcnow()
    record_audit(
        db,
        actor_user_id=moderator.id,
        action=f"report.{payload.status}",
        entity_type="report",
        entity_id=report.id,
        summary=payload.resolution_notes,
    )
    db.commit()
    db.refresh(report)
    return ReportOut(
        id=report.id,
        reporter_user_id=report.reporter_user_id,
        target_type=report.target_type,
        target_id=report.target_id,
        reason=report.reason,
        details=report.details,
        status=report.status,
        resolution_notes=report.resolution_notes,
        resolved_at=report.resolved_at,
        created_at=report.created_at,
    )


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)).all()
    return [
        AuditLogOut(
            id=a.id,
            actor_user_id=a.actor_user_id,
            action=a.action,
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            summary=a.summary,
            created_at=a.created_at,
        )
        for a in rows
    ]


@router.get("/integration-status")
def admin_integration_status(_admin: User = Depends(require_admin)):
    from app.trade.router import build_integration_status

    return build_integration_status()
