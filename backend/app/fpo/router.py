from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, require_org_membership
from app.core.errors import bad_request, conflict, forbidden, not_found
from app.farms.models import CropLot, InventoryLedgerEntry
from app.fpo.models import LotContribution, PooledLot
from app.fpo.schemas import (
    ContributionCreate,
    ContributionOut,
    PooledLotCreate,
    PooledLotOut,
)

router = APIRouter(prefix="/api/v1/pooled-lots", tags=["fpo"])


def _to_contrib_out(c: LotContribution) -> ContributionOut:
    return ContributionOut(
        id=c.id,
        pooled_lot_id=c.pooled_lot_id,
        lot_id=c.lot_id,
        contributor_organization_id=c.contributor_organization_id,
        quantity=c.quantity,
        unit=c.unit,
        consent_given=c.consent_given,
        consent_recorded_at=c.consent_recorded_at,
        agreed_farmer_rate=c.agreed_farmer_rate,
        currency_code=c.currency_code,
        status=c.status,
        created_at=c.created_at,
    )


def _to_pool_out(pool: PooledLot, contribs: list[LotContribution] | None = None, count: int = 0) -> PooledLotOut:
    return PooledLotOut(
        id=pool.id,
        organization_id=pool.organization_id,
        title=pool.title,
        crop_name=pool.crop_name,
        variety=pool.variety,
        category_slug=pool.category_slug,
        grade=pool.grade,
        unit=pool.unit,
        target_quantity=pool.target_quantity,
        total_quantity=pool.total_quantity,
        target_price_per_unit=pool.target_price_per_unit,
        currency_code=pool.currency_code,
        origin_country=pool.origin_country,
        origin_region=pool.origin_region,
        harvest_window_start=pool.harvest_window_start,
        harvest_window_end=pool.harvest_window_end,
        description=pool.description,
        status=pool.status,
        moderation_status=pool.moderation_status,
        contribution_count=count if contribs is None else len(contribs),
        contributions=[_to_contrib_out(c) for c in contribs] if contribs is not None else None,
        is_synthetic=pool.is_synthetic,
        created_at=pool.created_at,
        updated_at=pool.updated_at,
    )


@router.get("", response_model=list[PooledLotOut])
def list_pooled_lots(
    public: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if public:
        pools = db.scalars(
            select(PooledLot)
            .where(PooledLot.moderation_status == "approved")
            .order_by(PooledLot.created_at.desc())
        ).all()
        # Privacy: public list never exposes individual farmer contribution records
        return [_to_pool_out(p, contribs=None) for p in pools]

    if current_user.is_admin or current_user.is_moderator:
        pools = db.scalars(select(PooledLot).order_by(PooledLot.created_at.desc())).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        pools = db.scalars(
            select(PooledLot)
            .where(PooledLot.organization_id.in_(org_ids))
            .order_by(PooledLot.created_at.desc())
        ).all()

    results = []
    for p in pools:
        active_contribs = db.scalars(
            select(LotContribution).where(
                LotContribution.pooled_lot_id == p.id,
                LotContribution.status == "active",
            )
        ).all()
        results.append(_to_pool_out(p, contribs=list(active_contribs)))
    return results


@router.post("", response_model=PooledLotOut, status_code=status.HTTP_201_CREATED)
def create_pooled_lot(
    payload: PooledLotCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db, current_user, payload.organization_id, allowed_roles={"fpo_manager", "exporter"}
    )
    pool = PooledLot(
        organization_id=payload.organization_id,
        created_by_user_id=current_user.id,
        title=payload.title.strip(),
        crop_name=payload.crop_name.strip(),
        variety=payload.variety.strip() if payload.variety else None,
        category_slug=payload.category_slug.strip().lower(),
        grade=payload.grade.strip(),
        unit=payload.unit,
        target_quantity=payload.target_quantity,
        total_quantity=Decimal("0"),
        target_price_per_unit=payload.target_price_per_unit,
        currency_code=payload.currency_code.upper(),
        origin_country=payload.origin_country.upper(),
        origin_region=payload.origin_region.strip() if payload.origin_region else None,
        harvest_window_start=payload.harvest_window_start,
        harvest_window_end=payload.harvest_window_end,
        description=payload.description.strip() if payload.description else None,
        status="open",
        moderation_status="pending_review",
    )
    db.add(pool)
    db.commit()
    db.refresh(pool)
    return _to_pool_out(pool, contribs=[])


@router.get("/{pool_id}", response_model=PooledLotOut)
def get_pooled_lot(
    pool_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pool = db.get(PooledLot, pool_id)
    if pool is None:
        raise not_found("Pooled lot not found.")

    user_orgs = set(get_user_org_ids(db, current_user.id))
    is_owner_or_mod = (
        pool.organization_id in user_orgs or current_user.is_moderator or current_user.is_admin
    )
    active_contribs = list(
        db.scalars(
            select(LotContribution).where(
                LotContribution.pooled_lot_id == pool.id,
                LotContribution.status == "active",
            )
        ).all()
    )
    if is_owner_or_mod:
        return _to_pool_out(pool, contribs=active_contribs)
    if pool.moderation_status == "approved":
        # Unrelated companies see aggregated total & count only (no private farmer identities)
        return _to_pool_out(pool, contribs=None, count=len(active_contribs))
    raise forbidden("You do not have access to this pooled lot.")


@router.post(
    "/{pool_id}/contributions",
    response_model=ContributionOut,
    status_code=status.HTTP_201_CREATED,
)
def add_contribution(
    pool_id: str,
    payload: ContributionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allocate member crop lot quantity into a pooled lot transactionally.

    Uses SELECT ... FOR UPDATE on PostgreSQL and an atomic conditional UPDATE
    (`WHERE quantity_available >= :qty`) on all databases to prevent overselling.
    """
    if not payload.consent_given:
        raise bad_request("Explicit member consent is required to pool a crop lot.")

    pool = db.get(PooledLot, pool_id)
    if pool is None:
        raise not_found("Pooled lot not found.")
    if pool.status != "open":
        raise conflict(f"Pooled lot is not open for contributions (status: {pool.status}).")

    require_org_membership(
        db,
        current_user,
        pool.organization_id,
        allowed_roles={"fpo_manager", "exporter"},
    )

    lot_stmt = select(CropLot).where(CropLot.id == payload.lot_id)
    if db.bind and db.bind.dialect.name == "postgresql":
        lot_stmt = lot_stmt.with_for_update()
    lot = db.scalar(lot_stmt)
    if lot is None:
        raise not_found("Source crop lot not found.")

    # Prevent cross-tenant IDOR / unauthorized inventory drain:
    # caller must belong to the source lot's organization (or the lot must already be in the pool's org).
    if lot.organization_id != pool.organization_id:
        require_org_membership(
            db,
            current_user,
            lot.organization_id,
            allowed_roles={"farmer", "fpo_manager", "exporter"},
        )

    if lot.unit != pool.unit:
        raise bad_request(f"Unit mismatch: lot is '{lot.unit}' but pool requires '{pool.unit}'.")
    if lot.crop_name.strip().lower() != pool.crop_name.strip().lower():
        raise bad_request("Crop mismatch between source lot and pooled lot.")

    # Atomic conditional stock deduction prevents double-allocation under concurrency
    result = db.execute(
        update(CropLot)
        .where(
            CropLot.id == lot.id,
            CropLot.quantity_available >= payload.quantity,
        )
        .values(
            quantity_available=CropLot.quantity_available - payload.quantity,
            quantity_reserved=CropLot.quantity_reserved + payload.quantity,
        )
    )
    if result.rowcount != 1:
        db.rollback()
        raise conflict(
            "Insufficient available stock in source crop lot (anti-oversell guard)."
        )

    db.refresh(lot)
    contrib = LotContribution(
        pooled_lot_id=pool.id,
        lot_id=lot.id,
        contributor_organization_id=lot.organization_id,
        recorded_by_user_id=current_user.id,
        quantity=payload.quantity,
        unit=lot.unit,
        consent_given=True,
        agreed_farmer_rate=payload.agreed_farmer_rate,
        currency_code=payload.currency_code.upper(),
        status="active",
    )
    db.add(contrib)
    db.flush()

    db.add(
        InventoryLedgerEntry(
            lot_id=lot.id,
            actor_user_id=current_user.id,
            entry_type="pool_allocation",
            quantity_delta=-payload.quantity,
            balance_after=lot.quantity_available,
            unit=lot.unit,
            reference_type="pooled_lot",
            reference_id=pool.id,
            note=f"Allocated to pooled lot '{pool.title}' with member consent.",
        )
    )

    db.execute(
        update(PooledLot)
        .where(PooledLot.id == pool.id)
        .values(total_quantity=PooledLot.total_quantity + payload.quantity)
    )
    db.commit()
    db.refresh(contrib)
    return _to_contrib_out(contrib)


@router.delete("/{pool_id}/contributions/{contrib_id}", status_code=status.HTTP_200_OK)
def release_contribution(
    pool_id: str,
    contrib_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pool = db.get(PooledLot, pool_id)
    if pool is None:
        raise not_found("Pooled lot not found.")
    if pool.status != "open":
        raise conflict("Contributions can only be released while pooled lot is open.")
    require_org_membership(
        db, current_user, pool.organization_id, allowed_roles={"fpo_manager", "exporter"}
    )

    contrib = db.get(LotContribution, contrib_id)
    if contrib is None or contrib.pooled_lot_id != pool.id:
        raise not_found("Contribution not found.")
    if contrib.status != "active":
        raise conflict("Contribution has already been released.")

    # Atomic release
    updated = db.execute(
        update(LotContribution)
        .where(LotContribution.id == contrib.id, LotContribution.status == "active")
        .values(status="released")
    )
    if updated.rowcount != 1:
        db.rollback()
        raise conflict("Contribution already released.")

    db.execute(
        update(CropLot)
        .where(CropLot.id == contrib.lot_id)
        .values(
            quantity_available=CropLot.quantity_available + contrib.quantity,
            quantity_reserved=CropLot.quantity_reserved - contrib.quantity,
        )
    )
    db.execute(
        update(PooledLot)
        .where(PooledLot.id == pool.id)
        .values(total_quantity=PooledLot.total_quantity - contrib.quantity)
    )
    lot = db.get(CropLot, contrib.lot_id)
    db.add(
        InventoryLedgerEntry(
            lot_id=contrib.lot_id,
            actor_user_id=current_user.id,
            entry_type="pool_release",
            quantity_delta=contrib.quantity,
            balance_after=lot.quantity_available if lot else Decimal("0"),
            unit=contrib.unit,
            reference_type="pooled_lot",
            reference_id=pool.id,
            note="Released from pooled lot back to source crop lot.",
        )
    )
    db.commit()
    return {"status": "released", "contribution_id": contrib_id}
