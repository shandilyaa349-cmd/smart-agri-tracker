from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.auth.models import User
from app.core.database import get_db
from app.core.deps import (
    get_current_user,
    get_optional_user,
    get_user_org_ids,
    require_org_membership,
)
from app.core.errors import bad_request, forbidden, not_found
from app.moderation.models import UserBlock
from app.rfq.models import BuyerRFQ
from app.rfq.schemas import RFQCreate, RFQListResponse, RFQOut, RFQUpdate

router = APIRouter(prefix="/api/v1/rfqs", tags=["rfq"])


def _to_rfq_out(rfq: BuyerRFQ, buyer_name: str | None = None) -> RFQOut:
    return RFQOut(
        id=rfq.id,
        buyer_organization_id=rfq.buyer_organization_id,
        buyer_name=buyer_name,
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


@router.get("", response_model=RFQListResponse)
def list_rfqs(
    q: str | None = None,
    category: str | None = None,
    grade: str | None = None,
    destination_country: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    mine: bool = False,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    stmt = select(BuyerRFQ, Organization.name).join(
        Organization, Organization.id == BuyerRFQ.buyer_organization_id
    )

    if mine:
        if current_user is None:
            raise forbidden("Authentication required to list your own RFQs.")
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return RFQListResponse(items=[], total=0, limit=limit, offset=offset)
        stmt = stmt.where(BuyerRFQ.buyer_organization_id.in_(org_ids))
    else:
        stmt = stmt.where(BuyerRFQ.moderation_status == "approved")
        if status_filter is None:
            stmt = stmt.where(BuyerRFQ.status.in_(["open", "quotes_received"]))
        if current_user is not None:
            blocked_ids = list(
                db.scalars(
                    select(UserBlock.blocked_user_id).where(
                        UserBlock.blocker_user_id == current_user.id
                    )
                ).all()
            )
            if blocked_ids:
                stmt = stmt.where(BuyerRFQ.created_by_user_id.notin_(blocked_ids))

    if status_filter:
        stmt = stmt.where(BuyerRFQ.status == status_filter.strip().lower())
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                BuyerRFQ.title.ilike(pattern),
                BuyerRFQ.crop_name.ilike(pattern),
                BuyerRFQ.variety.ilike(pattern),
                BuyerRFQ.description.ilike(pattern),
            )
        )
    if category:
        stmt = stmt.where(BuyerRFQ.category_slug == category.strip().lower())
    if grade:
        stmt = stmt.where(BuyerRFQ.grade_required.ilike(f"%{grade.strip()}%"))
    if destination_country:
        stmt = stmt.where(BuyerRFQ.destination_country == destination_country.upper())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(stmt.order_by(BuyerRFQ.created_at.desc()).limit(limit).offset(offset)).all()
    return RFQListResponse(
        items=[_to_rfq_out(r, name) for r, name in rows],
        total=int(total),
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=RFQOut, status_code=status.HTTP_201_CREATED)
def create_rfq(
    payload: RFQCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db, current_user, payload.organization_id, allowed_roles={"buyer", "exporter"}
    )
    if (
        payload.delivery_window_start
        and payload.delivery_window_end
        and payload.delivery_window_end < payload.delivery_window_start
    ):
        raise bad_request("Delivery window end cannot be earlier than start.")

    org = db.get(Organization, payload.organization_id)
    if org is None:
        raise not_found("Buyer organization not found.")

    title = payload.title or f"{payload.quantity_required} {payload.unit} {payload.crop_name} to {payload.destination_country.upper()}"
    rfq = BuyerRFQ(
        buyer_organization_id=payload.organization_id,
        created_by_user_id=current_user.id,
        title=title.strip()[:200],
        crop_name=payload.crop_name.strip(),
        category_slug=payload.category_slug.strip().lower(),
        variety=payload.variety.strip() if payload.variety else None,
        grade_required=payload.grade_required.strip(),
        quantity_required=payload.quantity_required,
        unit=payload.unit,
        target_price_per_unit=payload.target_price_per_unit,
        currency_code=payload.currency_code.upper(),
        origin_country_preference=(
            payload.origin_country_preference.upper() if payload.origin_country_preference else None
        ),
        destination_country=payload.destination_country.upper(),
        delivery_window_start=payload.delivery_window_start,
        delivery_window_end=payload.delivery_window_end,
        packaging_notes=payload.packaging_notes.strip() if payload.packaging_notes else None,
        description=payload.description.strip() if payload.description else None,
        status="open",
        moderation_status="pending_review",
    )
    db.add(rfq)
    db.commit()
    db.refresh(rfq)
    return _to_rfq_out(rfq, org.name)


@router.get("/{rfq_id}", response_model=RFQOut)
def get_rfq(
    rfq_id: str,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    row = db.execute(
        select(BuyerRFQ, Organization.name)
        .join(Organization, Organization.id == BuyerRFQ.buyer_organization_id)
        .where(BuyerRFQ.id == rfq_id)
    ).first()
    if row is None:
        raise not_found("RFQ not found.")
    rfq, buyer_name = row

    if rfq.moderation_status == "approved":
        return _to_rfq_out(rfq, buyer_name)
    if current_user is None:
        raise forbidden("RFQ is pending moderation or unavailable.")
    if current_user.is_moderator or current_user.is_admin:
        return _to_rfq_out(rfq, buyer_name)
    if rfq.buyer_organization_id in get_user_org_ids(db, current_user.id):
        return _to_rfq_out(rfq, buyer_name)
    raise forbidden("RFQ is pending moderation or unavailable.")


@router.patch("/{rfq_id}", response_model=RFQOut)
def update_rfq(
    rfq_id: str,
    payload: RFQUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rfq = db.get(BuyerRFQ, rfq_id)
    if rfq is None:
        raise not_found("RFQ not found.")
    require_org_membership(
        db, current_user, rfq.buyer_organization_id, allowed_roles={"buyer", "exporter"}
    )
    for field in (
        "title",
        "grade_required",
        "quantity_required",
        "target_price_per_unit",
        "delivery_window_start",
        "delivery_window_end",
        "packaging_notes",
        "description",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(rfq, field, val.strip() if isinstance(val, str) else val)
    if payload.currency_code is not None:
        rfq.currency_code = payload.currency_code.upper()
    db.commit()
    db.refresh(rfq)
    org = db.get(Organization, rfq.buyer_organization_id)
    return _to_rfq_out(rfq, org.name if org else None)


@router.post("/{rfq_id}/close", response_model=RFQOut)
def close_rfq(
    rfq_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rfq = db.get(BuyerRFQ, rfq_id)
    if rfq is None:
        raise not_found("RFQ not found.")
    require_org_membership(
        db,
        current_user,
        rfq.buyer_organization_id,
        allowed_roles={"buyer", "exporter"},
        allow_moderator=True,
    )
    rfq.status = "cancelled"
    db.commit()
    db.refresh(rfq)
    org = db.get(Organization, rfq.buyer_organization_id)
    return _to_rfq_out(rfq, org.name if org else None)
