from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.catalog.models import ProductListing
from app.catalog.schemas import ListingOut
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, require_org_membership
from app.core.errors import bad_request, not_found
from app.farms.models import CropLot, Farm, InventoryLedgerEntry
from app.farms.schemas import (
    FarmCreate,
    FarmOut,
    FarmUpdate,
    LedgerEntryOut,
    LotCreate,
    LotOut,
    LotUpdate,
)

router = APIRouter(prefix="/api/v1", tags=["farms"])


def _to_farm_out(farm: Farm) -> FarmOut:
    return FarmOut(
        id=farm.id,
        organization_id=farm.organization_id,
        name=farm.name,
        country_code=farm.country_code,
        state_region=farm.state_region,
        district=farm.district,
        area_hectares=farm.area_hectares,
        primary_crops=farm.primary_crops,
        is_synthetic=farm.is_synthetic,
        created_at=farm.created_at,
        updated_at=farm.updated_at,
    )


def _to_lot_out(lot: CropLot) -> LotOut:
    return LotOut(
        id=lot.id,
        organization_id=lot.organization_id,
        farm_id=lot.farm_id,
        crop_name=lot.crop_name,
        variety=lot.variety,
        category_slug=lot.category_slug,
        grade=lot.grade,
        quantity_total=lot.quantity_total,
        quantity_available=lot.quantity_available,
        quantity_reserved=lot.quantity_reserved,
        unit=lot.unit,
        price_per_unit=lot.price_per_unit,
        currency_code=lot.currency_code,
        harvest_date=lot.harvest_date,
        expiry_date=lot.expiry_date,
        origin_country=lot.origin_country,
        origin_region=lot.origin_region,
        packaging=lot.packaging,
        min_order_quantity=lot.min_order_quantity,
        description=lot.description,
        status=lot.status,
        moderation_status=lot.moderation_status,
        client_draft_id=lot.client_draft_id,
        is_synthetic=lot.is_synthetic,
        created_at=lot.created_at,
        updated_at=lot.updated_at,
    )


@router.get("/farms", response_model=list[FarmOut])
def list_farms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_admin or current_user.is_moderator:
        farms = db.scalars(select(Farm).order_by(Farm.created_at.desc())).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        farms = db.scalars(
            select(Farm)
            .where(Farm.organization_id.in_(org_ids))
            .order_by(Farm.created_at.desc())
        ).all()
    return [_to_farm_out(f) for f in farms]


@router.post("/farms", response_model=FarmOut, status_code=status.HTTP_201_CREATED)
def create_farm(
    payload: FarmCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db, current_user, payload.organization_id, allowed_roles={"farmer", "fpo_manager"}
    )
    farm = Farm(
        organization_id=payload.organization_id,
        name=payload.name.strip(),
        country_code=payload.country_code.upper(),
        state_region=payload.state_region.strip() if payload.state_region else None,
        district=payload.district.strip() if payload.district else None,
        area_hectares=payload.area_hectares,
        primary_crops=payload.primary_crops.strip() if payload.primary_crops else None,
    )
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return _to_farm_out(farm)


@router.get("/farms/{farm_id}", response_model=FarmOut)
def get_farm(
    farm_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.get(Farm, farm_id)
    if farm is None:
        raise not_found("Farm not found.")
    require_org_membership(db, current_user, farm.organization_id, allow_moderator=True)
    return _to_farm_out(farm)


@router.patch("/farms/{farm_id}", response_model=FarmOut)
def update_farm(
    farm_id: str,
    payload: FarmUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.get(Farm, farm_id)
    if farm is None:
        raise not_found("Farm not found.")
    require_org_membership(
        db, current_user, farm.organization_id, allowed_roles={"farmer", "fpo_manager"}
    )
    for field in ("name", "state_region", "district", "area_hectares", "primary_crops"):
        val = getattr(payload, field)
        if val is not None:
            setattr(farm, field, val.strip() if isinstance(val, str) else val)
    db.commit()
    db.refresh(farm)
    return _to_farm_out(farm)


@router.get("/lots", response_model=list[LotOut])
def list_lots(
    q: str | None = None,
    category: str | None = None,
    grade: str | None = None,
    status_filter: str | None = None,
    org_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(CropLot)
    if org_id:
        require_org_membership(db, current_user, org_id, allow_moderator=True)
        stmt = stmt.where(CropLot.organization_id == org_id)
    elif not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(CropLot.organization_id.in_(org_ids))

    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                CropLot.crop_name.ilike(pattern),
                CropLot.variety.ilike(pattern),
                CropLot.origin_region.ilike(pattern),
            )
        )
    if category:
        stmt = stmt.where(CropLot.category_slug == category.strip().lower())
    if grade:
        stmt = stmt.where(CropLot.grade.ilike(f"%{grade.strip()}%"))
    if status_filter:
        stmt = stmt.where(CropLot.status == status_filter.strip().lower())

    lots = db.scalars(stmt.order_by(CropLot.created_at.desc())).all()
    return [_to_lot_out(l) for l in lots]


@router.post("/lots", response_model=LotOut, status_code=status.HTTP_201_CREATED)
def create_lot(
    payload: LotCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db,
        current_user,
        payload.organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )
    if payload.harvest_date and payload.expiry_date and payload.expiry_date < payload.harvest_date:
        raise bad_request("Expiry date cannot be earlier than harvest date.")
    if payload.farm_id:
        farm = db.get(Farm, payload.farm_id)
        if farm is None or farm.organization_id != payload.organization_id:
            raise bad_request("Farm does not belong to the specified organization.")

    # Support idempotent offline draft sync using client_draft_id
    if payload.client_draft_id:
        existing = db.scalar(
            select(CropLot).where(
                CropLot.organization_id == payload.organization_id,
                CropLot.client_draft_id == payload.client_draft_id,
            )
        )
        if existing is not None:
            return _to_lot_out(existing)

    lot = CropLot(
        organization_id=payload.organization_id,
        farm_id=payload.farm_id,
        created_by_user_id=current_user.id,
        crop_name=payload.crop_name.strip(),
        variety=payload.variety.strip() if payload.variety else None,
        category_slug=payload.category_slug.strip().lower(),
        grade=payload.grade.strip(),
        quantity_total=payload.quantity_total,
        quantity_available=payload.quantity_total,
        quantity_reserved=Decimal("0"),
        unit=payload.unit,
        price_per_unit=payload.price_per_unit,
        currency_code=payload.currency_code.upper(),
        harvest_date=payload.harvest_date,
        expiry_date=payload.expiry_date,
        origin_country=payload.origin_country.upper(),
        origin_region=payload.origin_region.strip() if payload.origin_region else None,
        packaging=payload.packaging.strip() if payload.packaging else None,
        min_order_quantity=payload.min_order_quantity,
        description=payload.description.strip() if payload.description else None,
        status="draft",
        moderation_status="pending_review",
        client_draft_id=payload.client_draft_id,
    )
    db.add(lot)
    db.flush()

    db.add(
        InventoryLedgerEntry(
            lot_id=lot.id,
            actor_user_id=current_user.id,
            entry_type="initial",
            quantity_delta=payload.quantity_total,
            balance_after=payload.quantity_total,
            unit=lot.unit,
            reference_type="lot",
            reference_id=lot.id,
            note="Initial crop lot quantity recorded.",
        )
    )
    db.commit()
    db.refresh(lot)
    return _to_lot_out(lot)


@router.get("/lots/{lot_id}", response_model=LotOut)
def get_lot(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lot = db.get(CropLot, lot_id)
    if lot is None:
        raise not_found("Crop lot not found.")
    require_org_membership(db, current_user, lot.organization_id, allow_moderator=True)
    return _to_lot_out(lot)


@router.patch("/lots/{lot_id}", response_model=LotOut)
def update_lot(
    lot_id: str,
    payload: LotUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lot = db.get(CropLot, lot_id)
    if lot is None:
        raise not_found("Crop lot not found.")
    require_org_membership(
        db,
        current_user,
        lot.organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )

    if payload.quantity_adjustment is not None and payload.quantity_adjustment != 0:
        new_avail = lot.quantity_available + payload.quantity_adjustment
        new_total = lot.quantity_total + payload.quantity_adjustment
        if new_avail < 0 or new_total < lot.quantity_reserved:
            raise bad_request("Adjustment would reduce available quantity below zero.")
        lot.quantity_available = new_avail
        lot.quantity_total = new_total
        db.add(
            InventoryLedgerEntry(
                lot_id=lot.id,
                actor_user_id=current_user.id,
                entry_type="adjustment",
                quantity_delta=payload.quantity_adjustment,
                balance_after=new_avail,
                unit=lot.unit,
                reference_type="lot",
                reference_id=lot.id,
                note=payload.adjustment_note or "Manual lot quantity adjustment.",
            )
        )

    for field in (
        "variety",
        "grade",
        "price_per_unit",
        "harvest_date",
        "expiry_date",
        "packaging",
        "min_order_quantity",
        "description",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(lot, field, val.strip() if isinstance(val, str) else val)
    if payload.currency_code is not None:
        lot.currency_code = payload.currency_code.upper()
    if lot.harvest_date and lot.expiry_date and lot.expiry_date < lot.harvest_date:
        raise bad_request("Expiry date cannot be earlier than harvest date.")

    db.commit()
    db.refresh(lot)
    return _to_lot_out(lot)


@router.get("/lots/{lot_id}/ledger", response_model=list[LedgerEntryOut])
def get_lot_ledger(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lot = db.get(CropLot, lot_id)
    if lot is None:
        raise not_found("Crop lot not found.")
    require_org_membership(db, current_user, lot.organization_id, allow_moderator=True)
    entries = db.scalars(
        select(InventoryLedgerEntry)
        .where(InventoryLedgerEntry.lot_id == lot_id)
        .order_by(InventoryLedgerEntry.created_at.asc())
    ).all()
    return [
        LedgerEntryOut(
            id=e.id,
            lot_id=e.lot_id,
            actor_user_id=e.actor_user_id,
            entry_type=e.entry_type,
            quantity_delta=e.quantity_delta,
            balance_after=e.balance_after,
            unit=e.unit,
            reference_type=e.reference_type,
            reference_id=e.reference_id,
            note=e.note,
            created_at=e.created_at,
        )
        for e in entries
    ]


@router.post("/lots/{lot_id}/publish", response_model=ListingOut, status_code=status.HTTP_201_CREATED)
def publish_lot_for_review(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lot = db.get(CropLot, lot_id)
    if lot is None:
        raise not_found("Crop lot not found.")
    require_org_membership(
        db,
        current_user,
        lot.organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )
    if lot.quantity_available <= 0:
        raise bad_request("Cannot publish a lot with zero available quantity.")

    title = f"{lot.crop_name} ({lot.variety}) - Grade {lot.grade}" if lot.variety else f"{lot.crop_name} - Grade {lot.grade}"
    listing = ProductListing(
        seller_organization_id=lot.organization_id,
        created_by_user_id=current_user.id,
        lot_id=lot.id,
        title=title[:200],
        crop_name=lot.crop_name,
        variety=lot.variety,
        category_slug=lot.category_slug,
        grade=lot.grade,
        available_quantity=lot.quantity_available,
        min_order_quantity=lot.min_order_quantity,
        unit=lot.unit,
        price_per_unit=lot.price_per_unit,
        currency_code=lot.currency_code,
        origin_country=lot.origin_country,
        origin_region=lot.origin_region,
        packaging=lot.packaging,
        description=lot.description,
        status="published",
        moderation_status="pending_review",
    )
    lot.status = "review"
    lot.moderation_status = "pending_review"
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return ListingOut(
        id=listing.id,
        seller_organization_id=listing.seller_organization_id,
        lot_id=listing.lot_id,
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
