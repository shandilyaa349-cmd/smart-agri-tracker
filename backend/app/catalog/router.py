from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.auth.models import User
from app.catalog.models import CropCategory, CropVariety, ProductListing
from app.catalog.schemas import (
    CropCategoryOut,
    CropVarietyOut,
    ListingCreate,
    ListingListResponse,
    ListingOut,
)
from app.core.database import get_db
from app.core.deps import (
    get_current_user,
    get_optional_user,
    get_user_org_ids,
    require_org_membership,
)
from app.core.errors import forbidden, not_found
from app.moderation.models import UserBlock

router = APIRouter(prefix="/api/v1", tags=["catalog"])


def _to_listing_out(listing: ProductListing, seller_name: str | None = None) -> ListingOut:
    return ListingOut(
        id=listing.id,
        seller_organization_id=listing.seller_organization_id,
        seller_name=seller_name,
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


@router.get("/catalog/categories", response_model=list[CropCategoryOut])
def list_categories(db: Session = Depends(get_db)):
    cats = db.scalars(select(CropCategory).order_by(CropCategory.name.asc())).all()
    return [
        CropCategoryOut(
            id=c.id,
            slug=c.slug,
            name=c.name,
            hs_code=c.hs_code,
            description=c.description,
        )
        for c in cats
    ]


@router.get("/catalog/varieties", response_model=list[CropVarietyOut])
def list_varieties(category_id: str | None = None, db: Session = Depends(get_db)):
    stmt = select(CropVariety).order_by(CropVariety.name.asc())
    if category_id:
        stmt = stmt.where(CropVariety.category_id == category_id)
    rows = db.scalars(stmt).all()
    return [
        CropVarietyOut(
            id=v.id,
            category_id=v.category_id,
            slug=v.slug,
            name=v.name,
            standard_grades=v.standard_grades,
        )
        for v in rows
    ]


@router.get("/listings", response_model=ListingListResponse)
def list_public_listings(
    q: str | None = None,
    category: str | None = None,
    grade: str | None = None,
    origin_country: str | None = None,
    min_qty: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    currency: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(ProductListing, Organization.name)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(
            ProductListing.moderation_status == "approved",
            ProductListing.status == "published",
        )
    )

    if current_user is not None:
        blocked_ids = list(
            db.scalars(
                select(UserBlock.blocked_user_id).where(
                    UserBlock.blocker_user_id == current_user.id
                )
            ).all()
        )
        if blocked_ids:
            stmt = stmt.where(ProductListing.created_by_user_id.notin_(blocked_ids))

    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                ProductListing.title.ilike(pattern),
                ProductListing.crop_name.ilike(pattern),
                ProductListing.variety.ilike(pattern),
                ProductListing.origin_region.ilike(pattern),
                ProductListing.description.ilike(pattern),
            )
        )
    if category:
        stmt = stmt.where(ProductListing.category_slug == category.strip().lower())
    if grade:
        stmt = stmt.where(ProductListing.grade.ilike(f"%{grade.strip()}%"))
    if origin_country:
        stmt = stmt.where(ProductListing.origin_country == origin_country.upper())
    if min_qty is not None:
        stmt = stmt.where(ProductListing.available_quantity >= min_qty)
    if max_price is not None:
        stmt = stmt.where(ProductListing.price_per_unit <= max_price)
    if currency:
        stmt = stmt.where(ProductListing.currency_code == currency.upper())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(ProductListing.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return ListingListResponse(
        items=[_to_listing_out(listing, seller_name) for listing, seller_name in rows],
        total=int(total),
        limit=limit,
        offset=offset,
    )


@router.get("/listings/mine", response_model=list[ListingOut])
def list_my_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org_ids = get_user_org_ids(db, current_user.id)
    if not org_ids:
        return []
    rows = db.execute(
        select(ProductListing, Organization.name)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(ProductListing.seller_organization_id.in_(org_ids))
        .order_by(ProductListing.created_at.desc())
    ).all()
    return [_to_listing_out(listing, seller_name) for listing, seller_name in rows]


@router.post("/listings", response_model=ListingOut, status_code=status.HTTP_201_CREATED)
def create_listing(
    payload: ListingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db,
        current_user,
        payload.seller_organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )
    org = db.get(Organization, payload.seller_organization_id)
    if org is None:
        raise not_found("Seller organization not found.")

    listing = ProductListing(
        seller_organization_id=payload.seller_organization_id,
        created_by_user_id=current_user.id,
        lot_id=payload.lot_id,
        pooled_lot_id=payload.pooled_lot_id,
        title=payload.title.strip(),
        crop_name=payload.crop_name.strip(),
        variety=payload.variety.strip() if payload.variety else None,
        category_slug=payload.category_slug.strip().lower(),
        grade=payload.grade.strip(),
        available_quantity=payload.available_quantity,
        min_order_quantity=payload.min_order_quantity,
        unit=payload.unit,
        price_per_unit=payload.price_per_unit,
        currency_code=payload.currency_code.upper(),
        origin_country=payload.origin_country.upper(),
        origin_region=payload.origin_region.strip() if payload.origin_region else None,
        packaging=payload.packaging.strip() if payload.packaging else None,
        description=payload.description.strip() if payload.description else None,
        status="published",
        moderation_status="pending_review",
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return _to_listing_out(listing, org.name)


@router.get("/listings/{listing_id}", response_model=ListingOut)
def get_listing(
    listing_id: str,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    row = db.execute(
        select(ProductListing, Organization.name)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(ProductListing.id == listing_id)
    ).first()
    if row is None:
        raise not_found("Listing not found.")
    listing, seller_name = row

    if listing.moderation_status == "approved" and listing.status == "published":
        return _to_listing_out(listing, seller_name)

    if current_user is None:
        raise forbidden("Listing is pending moderation or unavailable.")
    if current_user.is_moderator or current_user.is_admin:
        return _to_listing_out(listing, seller_name)
    org_ids = get_user_org_ids(db, current_user.id)
    if listing.seller_organization_id in org_ids:
        return _to_listing_out(listing, seller_name)
    raise forbidden("Listing is pending moderation or unavailable.")
