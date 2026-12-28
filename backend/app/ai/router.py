from __future__ import annotations

from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.accounts.models import Organization
from app.ai.engine import (
    BASE_META,
    build_compliance_checklist,
    calculate_landed_cost,
    detect_prompt_injection,
    draft_b2b_message,
    parse_crop_draft,
    parse_rfq_assist,
)
from app.ai.schemas import (
    ComplianceChecklistRequest,
    CropDraftRequest,
    LandedCostRequest,
    MatchExplainRequest,
    MessageDraftRequest,
    ReportRequest,
    ResearchRequest,
    RfqAssistRequest,
)
from app.auth.models import User
from app.catalog.models import ProductListing
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids
from app.core.errors import forbidden, not_found
from app.fpo.models import LotContribution, PooledLot
from app.matching.engine import score_supply_against_rfq
from app.orders.models import Order
from app.rfq.models import BuyerRFQ
from app.trade.models import OfficialSource, SettlementRecord

router = APIRouter(prefix="/api/v1/ai", tags=["intelligence"])


@router.post("/crop-draft")
def ai_crop_draft(payload: CropDraftRequest):
    return parse_crop_draft(payload.text, payload.default_country)


@router.post("/rfq-assist")
def ai_rfq_assist(payload: RfqAssistRequest):
    return parse_rfq_assist(payload.text, payload.default_destination)


@router.post("/match-explain")
def ai_match_explain(
    payload: MatchExplainRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rfq = db.get(BuyerRFQ, payload.rfq_id)
    if rfq is None:
        raise not_found("RFQ not found.")
    user_orgs = set(get_user_org_ids(db, current_user.id))
    if (
        rfq.moderation_status != "approved"
        and rfq.buyer_organization_id not in user_orgs
        and not (current_user.is_moderator or current_user.is_admin)
    ):
        raise forbidden("RFQ is not accessible.")

    stmt = (
        select(ProductListing, Organization)
        .join(Organization, Organization.id == ProductListing.seller_organization_id)
        .where(
            ProductListing.moderation_status == "approved",
            ProductListing.status == "published",
        )
    )
    if payload.listing_id:
        stmt = stmt.where(ProductListing.id == payload.listing_id)

    explanations = []
    for listing, seller_org in db.execute(stmt).all():
        res = score_supply_against_rfq(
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
        if res is None:
            continue
        score, reasons, missing_info, limitations = res
        explanations.append(
            {
                "listing_id": listing.id,
                "seller_name": seller_org.name,
                "score": score,
                "summary": f"{listing.title} scored {score}/100 against RFQ '{rfq.title}'.",
                "reasons": reasons,
                "missing_info": missing_info,
                "limitations": limitations,
            }
        )
    explanations.sort(key=lambda e: e["score"], reverse=True)
    return {
        **BASE_META,
        "prompt_injection_warnings": [],
        "rfq_id": rfq.id,
        "explanations": explanations,
    }


@router.post("/research")
def ai_research(payload: ResearchRequest, db: Session = Depends(get_db)):
    clean_q, warnings = detect_prompt_injection(payload.query)
    pattern = f"%{clean_q}%"
    stmt = select(OfficialSource)
    if clean_q:
        stmt = stmt.where(
            or_(
                OfficialSource.name.ilike(pattern),
                OfficialSource.code.ilike(pattern),
                OfficialSource.category.ilike(pattern),
                OfficialSource.description.ilike(pattern),
            )
        )
    if payload.category:
        stmt = stmt.where(OfficialSource.category == payload.category.strip().lower())
    rows = db.scalars(stmt.order_by(OfficialSource.name.asc())).all()
    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "query": clean_q,
        "citations": [
            {
                "code": s.code,
                "name": s.name,
                "url": s.url,
                "category": s.category,
                "country_scope": s.country_scope,
                "description": s.description,
                "last_reviewed_at": s.last_reviewed_at.isoformat() if s.last_reviewed_at else None,
            }
            for s in rows
        ],
        "notice": "Returns vetted entries from the internal Official Source Registry only. Does not scrape third-party sites or infer buyer intent.",
    }


@router.post("/compliance-checklist")
def ai_compliance_checklist(payload: ComplianceChecklistRequest):
    return build_compliance_checklist(
        payload.crop_name, payload.origin_country, payload.destination_country
    )


@router.post("/landed-cost")
def ai_landed_cost(payload: LandedCostRequest):
    return calculate_landed_cost(
        quantity=payload.quantity,
        unit=payload.unit,
        fob_unit_price=payload.fob_unit_price,
        currency_code=payload.currency_code,
        freight_total=payload.freight_total,
        insurance_total=payload.insurance_total,
        packhouse_total=payload.packhouse_total,
        inspection_total=payload.inspection_total,
        port_handling_total=payload.port_handling_total,
        duty_pct=payload.duty_pct,
        other_fees_total=payload.other_fees_total,
    )


@router.post("/message-draft")
def ai_message_draft(payload: MessageDraftRequest):
    return draft_b2b_message(
        purpose=payload.purpose,
        recipient_name=payload.recipient_name,
        crop_name=payload.crop_name,
        quantity=payload.quantity,
        unit=payload.unit,
        price_per_unit=payload.price_per_unit,
        currency_code=payload.currency_code,
        notes=payload.notes,
    )


@router.post("/report")
def ai_report(
    payload: ReportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_title, warnings = detect_prompt_injection(payload.title or "Farmer-to-World Summary Report")
    sections: list[dict] = []
    org_ids = set(get_user_org_ids(db, current_user.id))

    if payload.order_id:
        order = db.get(Order, payload.order_id)
        if order is None:
            raise not_found("Order not found.")
        if (
            not (current_user.is_admin or current_user.is_moderator)
            and order.buyer_organization_id not in org_ids
            and order.seller_organization_id not in org_ids
        ):
            raise forbidden("You do not have access to this order.")
        settlements = db.scalars(
            select(SettlementRecord).where(SettlementRecord.order_id == order.id)
        ).all()
        total_net = sum((s.net_amount for s in settlements), Decimal("0"))
        sections.append(
            {
                "heading": f"Manual Order {order.order_number}",
                "status": order.status,
                "is_escrow": False,
                "quantity": f"{order.quantity} {order.unit}",
                "order_total": f"{order.currency_code} {order.total_amount}",
                "settlement_count": len(settlements),
                "total_reconciled_net": str(total_net),
            }
        )

    if payload.pooled_lot_id:
        pool = db.get(PooledLot, payload.pooled_lot_id)
        if pool is None:
            raise not_found("Pooled lot not found.")
        if (
            not (current_user.is_admin or current_user.is_moderator)
            and pool.organization_id not in org_ids
            and pool.moderation_status != "approved"
        ):
            raise forbidden("You do not have access to this pooled lot.")
        contribs = db.scalars(
            select(LotContribution).where(
                LotContribution.pooled_lot_id == pool.id,
                LotContribution.status == "active",
            )
        ).all()
        sections.append(
            {
                "heading": f"Pooled Lot: {pool.title}",
                "crop": f"{pool.crop_name} ({pool.grade})",
                "pooled_total": f"{pool.total_quantity} {pool.unit}",
                "target_quantity": f"{pool.target_quantity} {pool.unit}" if pool.target_quantity else None,
                "active_member_contributions": len(contribs),
            }
        )

    if payload.items:
        sections.append({"heading": "User-supplied items", "count": len(payload.items), "items": payload.items[:50]})

    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "title": clean_title,
        "sections": sections,
        "notice": "Deterministic summary generated from authorized records only. Verify figures manually before sharing externally.",
    }
