from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids
from app.core.errors import forbidden, not_found
from app.orders.models import Order, OrderStatusEvent
from app.orders.schemas import OrderOut, OrderStatusEventOut, OrderStatusUpdate

router = APIRouter(prefix="/api/v1/orders", tags=["orders"])


def to_order_out(order: Order, include_events: bool = False) -> OrderOut:
    events = None
    if include_events:
        events = [
            OrderStatusEventOut(
                id=e.id,
                order_id=e.order_id,
                actor_user_id=e.actor_user_id,
                from_status=e.from_status,
                to_status=e.to_status,
                source=e.source,
                note=e.note,
                created_at=e.created_at,
            )
            for e in order.events
        ]
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        quote_id=order.quote_id,
        rfq_id=order.rfq_id,
        buyer_organization_id=order.buyer_organization_id,
        seller_organization_id=order.seller_organization_id,
        lot_id=order.lot_id,
        pooled_lot_id=order.pooled_lot_id,
        crop_name=order.crop_name,
        quantity=order.quantity,
        unit=order.unit,
        unit_price=order.unit_price,
        total_amount=order.total_amount,
        currency_code=order.currency_code,
        incoterm=order.incoterm,
        status=order.status,
        is_escrow=False,
        payment_record_status=order.payment_record_status,
        notes=order.notes,
        events=events,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


@router.get("", response_model=list[OrderOut])
def list_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_admin or current_user.is_moderator:
        orders = db.scalars(select(Order).order_by(Order.created_at.desc())).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        orders = db.scalars(
            select(Order)
            .where(
                or_(
                    Order.buyer_organization_id.in_(org_ids),
                    Order.seller_organization_id.in_(org_ids),
                )
            )
            .order_by(Order.created_at.desc())
        ).all()
    return [to_order_out(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None:
        raise not_found("Order not found.")
    user_orgs = set(get_user_org_ids(db, current_user.id))
    if (
        order.buyer_organization_id not in user_orgs
        and order.seller_organization_id not in user_orgs
        and not (current_user.is_moderator or current_user.is_admin)
    ):
        raise forbidden("You do not have access to this order.")
    return to_order_out(order, include_events=True)


@router.patch("/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: str,
    payload: OrderStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.get(Order, order_id)
    if order is None:
        raise not_found("Order not found.")
    user_orgs = set(get_user_org_ids(db, current_user.id))
    if (
        order.buyer_organization_id not in user_orgs
        and order.seller_organization_id not in user_orgs
        and not (current_user.is_moderator or current_user.is_admin)
    ):
        raise forbidden("You do not have permission to update this order.")

    prev = order.status
    order.status = payload.status
    db.add(
        OrderStatusEvent(
            order_id=order.id,
            actor_user_id=current_user.id,
            from_status=prev,
            to_status=payload.status,
            source="manual_record",
            note=payload.note,
        )
    )
    db.commit()
    db.refresh(order)
    return to_order_out(order, include_events=True)
