from __future__ import annotations

import secrets
from decimal import Decimal
from fastapi import APIRouter, Depends, status
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, record_audit, require_org_membership
from app.core.errors import conflict, forbidden, not_found
from app.core.types import utcnow
from app.farms.models import CropLot
from app.fpo.models import PooledLot
from app.orders.models import Order, OrderStatusEvent
from app.orders.router import to_order_out
from app.quotes.models import Quote, QuoteVersion
from app.quotes.schemas import (
    QuoteAccept,
    QuoteAcceptResponse,
    QuoteCreate,
    QuoteOut,
    QuoteReject,
    QuoteRevise,
    QuoteVersionOut,
)
from app.rfq.models import BuyerRFQ

router = APIRouter(prefix="/api/v1/quotes", tags=["quotes"])


def _to_quote_out(quote: Quote, include_versions: bool = False) -> QuoteOut:
    versions = None
    if include_versions:
        versions = [
            QuoteVersionOut(
                id=v.id,
                version_number=v.version_number,
                quantity=v.quantity,
                unit=v.unit,
                unit_price=v.unit_price,
                total_amount=v.total_amount,
                currency_code=v.currency_code,
                incoterm=v.incoterm,
                valid_until=v.valid_until,
                notes=v.notes,
                created_by_user_id=v.created_by_user_id,
                created_at=v.created_at,
            )
            for v in quote.versions
        ]
    return QuoteOut(
        id=quote.id,
        rfq_id=quote.rfq_id,
        buyer_organization_id=quote.buyer_organization_id,
        seller_organization_id=quote.seller_organization_id,
        lot_id=quote.lot_id,
        pooled_lot_id=quote.pooled_lot_id,
        current_version=quote.current_version,
        quantity=quote.quantity,
        unit=quote.unit,
        unit_price=quote.unit_price,
        total_amount=quote.total_amount,
        currency_code=quote.currency_code,
        incoterm=quote.incoterm,
        valid_until=quote.valid_until,
        notes=quote.notes,
        status=quote.status,
        accepted_at=quote.accepted_at,
        rejection_reason=quote.rejection_reason,
        versions=versions,
        created_at=quote.created_at,
        updated_at=quote.updated_at,
    )


def _generate_order_number() -> str:
    return f"FTW-{utcnow().strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"


@router.get("", response_model=list[QuoteOut])
def list_quotes(
    rfq_id: str | None = None,
    status_filter: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Quote)
    if not (current_user.is_admin or current_user.is_moderator):
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        stmt = stmt.where(
            or_(
                Quote.buyer_organization_id.in_(org_ids),
                Quote.seller_organization_id.in_(org_ids),
            )
        )
    if rfq_id:
        stmt = stmt.where(Quote.rfq_id == rfq_id)
    if status_filter:
        stmt = stmt.where(Quote.status == status_filter.strip().lower())
    quotes = db.scalars(stmt.order_by(Quote.created_at.desc())).all()
    return [_to_quote_out(q, include_versions=False) for q in quotes]


@router.post("", response_model=QuoteOut, status_code=status.HTTP_201_CREATED)
def create_quote(
    payload: QuoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_org_membership(
        db,
        current_user,
        payload.seller_organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )
    rfq = db.get(BuyerRFQ, payload.rfq_id)
    if rfq is None:
        raise not_found("Target RFQ not found.")
    if rfq.status not in ("open", "quotes_received"):
        raise conflict(f"RFQ is not accepting quotes (status: {rfq.status}).")

    if payload.lot_id is not None:
        lot = db.get(CropLot, payload.lot_id)
        if lot is None:
            raise not_found("Referenced crop lot not found.")
        if lot.organization_id != payload.seller_organization_id:
            raise forbidden("Referenced crop lot does not belong to seller organization.")

    if payload.pooled_lot_id is not None:
        pool = db.get(PooledLot, payload.pooled_lot_id)
        if pool is None:
            raise not_found("Referenced pooled lot not found.")
        if pool.organization_id != payload.seller_organization_id:
            raise forbidden("Referenced pooled lot does not belong to seller organization.")

    if payload.idempotency_key:
        existing = db.scalar(
            select(Quote).where(
                Quote.seller_organization_id == payload.seller_organization_id,
                Quote.idempotency_key == payload.idempotency_key,
            )
        )
        if existing is not None:
            return _to_quote_out(existing, include_versions=True)

    total = (payload.quantity * payload.unit_price).quantize(Decimal("0.0001"))
    quote = Quote(
        rfq_id=rfq.id,
        buyer_organization_id=rfq.buyer_organization_id,
        seller_organization_id=payload.seller_organization_id,
        created_by_user_id=current_user.id,
        lot_id=payload.lot_id,
        pooled_lot_id=payload.pooled_lot_id,
        current_version=1,
        quantity=payload.quantity,
        unit=payload.unit,
        unit_price=payload.unit_price,
        total_amount=total,
        currency_code=payload.currency_code.upper(),
        incoterm=payload.incoterm.upper() if payload.incoterm else None,
        valid_until=payload.valid_until,
        notes=payload.notes.strip() if payload.notes else None,
        status="submitted" if payload.submit else "draft",
        idempotency_key=payload.idempotency_key,
    )
    db.add(quote)
    db.flush()

    db.add(
        QuoteVersion(
            quote_id=quote.id,
            version_number=1,
            quantity=quote.quantity,
            unit=quote.unit,
            unit_price=quote.unit_price,
            total_amount=quote.total_amount,
            currency_code=quote.currency_code,
            incoterm=quote.incoterm,
            valid_until=quote.valid_until,
            notes=quote.notes,
            created_by_user_id=current_user.id,
        )
    )
    if payload.submit and rfq.status == "open":
        rfq.status = "quotes_received"
    db.commit()
    db.refresh(quote)
    return _to_quote_out(quote, include_versions=True)


@router.get("/{quote_id}", response_model=QuoteOut)
def get_quote(
    quote_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quote = db.get(Quote, quote_id)
    if quote is None:
        raise not_found("Quote not found.")
    user_orgs = set(get_user_org_ids(db, current_user.id))
    if (
        quote.buyer_organization_id not in user_orgs
        and quote.seller_organization_id not in user_orgs
        and not (current_user.is_moderator or current_user.is_admin)
    ):
        raise forbidden("You do not have access to this quote.")
    return _to_quote_out(quote, include_versions=True)


@router.post("/{quote_id}/submit", response_model=QuoteOut)
def submit_quote(
    quote_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quote = db.get(Quote, quote_id)
    if quote is None:
        raise not_found("Quote not found.")
    require_org_membership(
        db, current_user, quote.seller_organization_id, allowed_roles={"farmer", "fpo_manager", "exporter"}
    )
    if quote.status != "draft":
        raise conflict(f"Only draft quotes can be submitted (current: {quote.status}).")
    quote.status = "submitted"
    rfq = db.get(BuyerRFQ, quote.rfq_id)
    if rfq and rfq.status == "open":
        rfq.status = "quotes_received"
    db.commit()
    db.refresh(quote)
    return _to_quote_out(quote, include_versions=True)


@router.post("/{quote_id}/revise", response_model=QuoteOut)
def revise_quote(
    quote_id: str,
    payload: QuoteRevise,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quote = db.get(Quote, quote_id)
    if quote is None:
        raise not_found("Quote not found.")
    require_org_membership(
        db,
        current_user,
        quote.seller_organization_id,
        allowed_roles={"farmer", "fpo_manager", "exporter"},
    )
    if quote.status not in ("draft", "submitted", "revised"):
        raise conflict(f"Cannot revise a quote in status '{quote.status}'.")

    if payload.quantity is not None:
        quote.quantity = payload.quantity
    if payload.unit_price is not None:
        quote.unit_price = payload.unit_price
    if payload.currency_code is not None:
        quote.currency_code = payload.currency_code.upper()
    if payload.incoterm is not None:
        quote.incoterm = payload.incoterm.upper()
    if payload.valid_until is not None:
        quote.valid_until = payload.valid_until
    if payload.notes is not None:
        quote.notes = payload.notes.strip()

    quote.total_amount = (quote.quantity * quote.unit_price).quantize(Decimal("0.0001"))
    quote.current_version += 1
    quote.status = "revised" if payload.submit else "draft"

    db.add(
        QuoteVersion(
            quote_id=quote.id,
            version_number=quote.current_version,
            quantity=quote.quantity,
            unit=quote.unit,
            unit_price=quote.unit_price,
            total_amount=quote.total_amount,
            currency_code=quote.currency_code,
            incoterm=quote.incoterm,
            valid_until=quote.valid_until,
            notes=quote.notes,
            created_by_user_id=current_user.id,
        )
    )
    db.commit()
    db.refresh(quote)
    return _to_quote_out(quote, include_versions=True)


@router.post("/{quote_id}/reject", response_model=QuoteOut)
def reject_quote(
    quote_id: str,
    payload: QuoteReject,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quote = db.get(Quote, quote_id)
    if quote is None:
        raise not_found("Quote not found.")
    require_org_membership(
        db, current_user, quote.buyer_organization_id, allowed_roles={"buyer", "exporter"}
    )
    if quote.status not in ("submitted", "revised"):
        raise conflict(f"Cannot reject a quote in status '{quote.status}'.")
    quote.status = "rejected"
    quote.rejection_reason = payload.reason.strip() if payload.reason else None
    db.commit()
    db.refresh(quote)
    return _to_quote_out(quote, include_versions=True)


@router.post("/{quote_id}/accept", response_model=QuoteAcceptResponse)
def accept_quote(
    quote_id: str,
    payload: QuoteAccept | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Accept a submitted/revised quote and create a single manual Order atomically.

    Idempotent: repeated accept requests on an already-accepted quote return the
    existing Order with `already_accepted=True` rather than creating duplicates.
    """
    quote = db.get(Quote, quote_id)
    if quote is None:
        raise not_found("Quote not found.")
    require_org_membership(
        db, current_user, quote.buyer_organization_id, allowed_roles={"buyer", "exporter"}
    )

    # Fast-path idempotent replay
    if quote.status == "accepted":
        existing_order = db.scalar(select(Order).where(Order.quote_id == quote.id))
        if existing_order is not None:
            return QuoteAcceptResponse(
                quote=_to_quote_out(quote, include_versions=True),
                order=to_order_out(existing_order, include_events=True),
                already_accepted=True,
            )

    now = utcnow()
    idem_key = payload.idempotency_key if payload else None
    updated = db.execute(
        update(Quote)
        .where(
            Quote.id == quote.id,
            Quote.status.in_(["submitted", "revised"]),
        )
        .values(
            status="accepted",
            accepted_at=now,
            accepted_by_user_id=current_user.id,
            accept_idempotency_key=idem_key,
        )
    )
    if updated.rowcount != 1:
        db.rollback()
        refreshed = db.get(Quote, quote_id)
        if refreshed and refreshed.status == "accepted":
            existing_order = db.scalar(select(Order).where(Order.quote_id == refreshed.id))
            if existing_order is not None:
                return QuoteAcceptResponse(
                    quote=_to_quote_out(refreshed, include_versions=True),
                    order=to_order_out(existing_order, include_events=True),
                    already_accepted=True,
                )
        status_label = refreshed.status if refreshed else "unknown"
        raise conflict(f"Quote cannot be accepted from status '{status_label}'.")

    rfq = db.get(BuyerRFQ, quote.rfq_id)
    order = Order(
        order_number=_generate_order_number(),
        quote_id=quote.id,
        rfq_id=quote.rfq_id,
        buyer_organization_id=quote.buyer_organization_id,
        seller_organization_id=quote.seller_organization_id,
        lot_id=quote.lot_id,
        pooled_lot_id=quote.pooled_lot_id,
        crop_name=rfq.crop_name if rfq else "Agricultural Produce",
        quantity=quote.quantity,
        unit=quote.unit,
        unit_price=quote.unit_price,
        total_amount=quote.total_amount,
        currency_code=quote.currency_code,
        incoterm=quote.incoterm,
        status="confirmed",
        is_escrow=False,
        payment_record_status="manual_unverified",
        notes="Created from accepted quote. Manual trade record only (no escrow).",
    )
    db.add(order)
    db.flush()

    db.add(
        OrderStatusEvent(
            order_id=order.id,
            actor_user_id=current_user.id,
            from_status=None,
            to_status="confirmed",
            source="manual_record",
            note=f"Order confirmed from quote v{quote.current_version}.",
        )
    )
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="quote.accepted",
        entity_type="quote",
        entity_id=quote.id,
        summary=f"Quote accepted; created manual order {order.order_number}.",
    )
    db.commit()
    db.refresh(quote)
    db.refresh(order)
    return QuoteAcceptResponse(
        quote=_to_quote_out(quote, include_versions=True),
        order=to_order_out(order, include_events=True),
        already_accepted=False,
    )
