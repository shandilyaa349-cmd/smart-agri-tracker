from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

PAYMENT_CUSTODY_NOTICE = (
    "Manual status record only. Farmer-to-World does not hold funds, process payments, or provide escrow."
)

OrderStatus = Literal[
    "confirmed",
    "documents_pending",
    "ready_for_shipment",
    "dispatched",
    "delivered",
    "reconciled",
    "disputed",
    "cancelled",
]


class OrderStatusEventOut(BaseModel):
    id: str
    order_id: str
    actor_user_id: str
    from_status: str | None = None
    to_status: str
    source: str
    note: str | None = None
    created_at: datetime


class OrderOut(BaseModel):
    id: str
    order_number: str
    quote_id: str
    rfq_id: str
    buyer_organization_id: str
    seller_organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    crop_name: str
    quantity: DecStr
    unit: str
    unit_price: DecStr
    total_amount: DecStr
    currency_code: str
    incoterm: str | None = None
    status: str
    is_escrow: bool = False
    payment_record_status: str
    payment_custody_notice: str = PAYMENT_CUSTODY_NOTICE
    notes: str | None = None
    events: list[OrderStatusEventOut] | None = None
    created_at: datetime
    updated_at: datetime


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
    note: str | None = Field(default=None, max_length=1000)
