from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.auth.models import User
from app.catalog.models import ProductListing
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, require_org_membership
from app.core.errors import forbidden, not_found
from app.farms.models import CropLot
from app.matching.engine import score_supply_against_rfq
from app.matching.schemas import (
    LotMatchCandidate,
    LotMatchResponse,
    RfqMatchCandidate,
    RfqMatchResponse,
)
from app.rfq.models import BuyerRFQ

router = APIRouter(prefix="/api/v1/matches", tags=["matching"])


@router.get("/for-rfq/{rfq_id}", response_model=RfqMatchResponse)
def match_listings_for_rfq(
    rfq_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rfq = db.get(BuyerRFQ, rfq_id)
    if rfq is None:
        raise not_found("RFQ not found.")
    user_orgs = set(get_user_org_ids(db, current_user.id))
    if (
        rfq.moderation_status != "approved"
        and rfq.buyer_organization_id not in user_orgs
        and not (current_user.is_moderator or current_user.is_admin)
    ):
        raise forbidden("RFQ is not publicly available for matching.")

    rows = db.execute(
        select(ProductListing, Organization)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(
            ProductListing.moderation_status == "approved",
            ProductListing.status == "published",
            ProductListing.available_quantity > 0,
        )
    ).all()

    candidates: list[RfqMatchCandidate] = []
    for listing, seller_org in rows:
        result = score_supply_against_rfq(
            rfq_crop=rfq.crop_name,
            rfq_category=rfq.category_slug,
            rfq_variety=rfq.variety,
            rfq_grade=rfq.grade_required,
            rfq_qty=rfq.quantity_required,
            rfq_unit=rfq.unit,
            rfq_origin_pref=rfq.origin_country_preference,
            supply_crop=listing.crop_name,
            supply_category=listing.category_slug,
            supply_variety=listing.variety,
            supply_grade=listing.grade,
            supply_qty=listing.available_quantity,
            supply_unit=listing.unit,
            supply_origin=listing.origin_country,
            supply_price=listing.price_per_unit,
            seller_verified=seller_org.verification_status == "verified",
        )
        if result is None:
            continue
        score, reasons, missing_info, limitations = result
        candidates.append(
            RfqMatchCandidate(
                listing_id=listing.id,
                lot_id=listing.lot_id,
                pooled_lot_id=listing.pooled_lot_id,
                seller_organization_id=seller_org.id,
                seller_name=seller_org.name,
                title=listing.title,
                crop_name=listing.crop_name,
                variety=listing.variety,
                grade=listing.grade,
                available_quantity=listing.available_quantity,
                unit=listing.unit,
                price_per_unit=listing.price_per_unit,
                currency_code=listing.currency_code,
                origin_country=listing.origin_country,
                score=score,
                reasons=reasons,
                missing_info=missing_info,
                limitations=limitations,
            )
        )

    candidates.sort(key=lambda c: c.score, reverse=True)
    return RfqMatchResponse(rfq_id=rfq.id, matches=candidates)


@router.get("/for-lot/{lot_id}", response_model=LotMatchResponse)
def match_rfqs_for_lot(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lot = db.get(CropLot, lot_id)
    if lot is None:
        raise not_found("Crop lot not found.")
    require_org_membership(db, current_user, lot.organization_id, allow_moderator=True)

    rows = db.execute(
        select(BuyerRFQ, Organization)
        .join(Organization, Organization.id == BuyerRFQ.buyer_organization_id)
        .where(
            BuyerRFQ.moderation_status == "approved",
            BuyerRFQ.status.in_(["open", "quotes_received"]),
        )
    ).all()

    candidates: list[LotMatchCandidate] = []
    for rfq, buyer_org in rows:
        result = score_supply_against_rfq(
            rfq_crop=rfq.crop_name,
            rfq_category=rfq.category_slug,
            rfq_variety=rfq.variety,
            rfq_grade=rfq.grade_required,
            rfq_qty=rfq.quantity_required,
            rfq_unit=rfq.unit,
            rfq_origin_pref=rfq.origin_country_preference,
            supply_crop=lot.crop_name,
            supply_category=lot.category_slug,
            supply_variety=lot.variety,
            supply_grade=lot.grade,
            supply_qty=lot.quantity_available,
            supply_unit=lot.unit,
            supply_origin=lot.origin_country,
            supply_price=lot.price_per_unit,
            seller_verified=False,
        )
        if result is None:
            continue
        score, reasons, missing_info, limitations = result
        candidates.append(
            LotMatchCandidate(
                rfq_id=rfq.id,
                buyer_organization_id=buyer_org.id,
                buyer_name=buyer_org.name,
                title=rfq.title,
                crop_name=rfq.crop_name,
                variety=rfq.variety,
                grade_required=rfq.grade_required,
                quantity_required=rfq.quantity_required,
                unit=rfq.unit,
                target_price_per_unit=rfq.target_price_per_unit,
                currency_code=rfq.currency_code,
                destination_country=rfq.destination_country,
                score=score,
                reasons=reasons,
                missing_info=missing_info,
                limitations=limitations,
            )
        )

    candidates.sort(key=lambda c: c.score, reverse=True)
    return LotMatchResponse(lot_id=lot.id, matches=candidates)
