from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr
from app.orders.schemas import OrderOut

UnitType = Literal["kg", "mt", "crate", "box"]


class QuoteCreate(BaseModel):
    rfq_id: str
    seller_organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    quantity: Decimal = Field(gt=0)
    unit: UnitType = "mt"
    unit_price: Decimal = Field(ge=0)
    currency_code: str = Field(default="USD", min_length=3, max_length=3)
    incoterm: str | None = Field(default=None, max_length=20)
    valid_until: date | None = None
    notes: str | None = Field(default=None, max_length=2000)
    submit: bool = True
    idempotency_key: str | None = Field(default=None, max_length=120)


class QuoteRevise(BaseModel):
    quantity: Decimal | None = Field(default=None, gt=0)
    unit_price: Decimal | None = Field(default=None, ge=0)
    currency_code: str | None = Field(default=None, min_length=3, max_length=3)
    incoterm: str | None = Field(default=None, max_length=20)
    valid_until: date | None = None
    notes: str | None = Field(default=None, max_length=2000)
    submit: bool = True


class QuoteReject(BaseModel):
    reason: str | None = Field(default=None, max_length=500)


class QuoteAccept(BaseModel):
    idempotency_key: str | None = Field(default=None, max_length=120)


class QuoteVersionOut(BaseModel):
    id: str
    version_number: int
    quantity: DecStr
    unit: str
    unit_price: DecStr
    total_amount: DecStr
    currency_code: str
    incoterm: str | None = None
    valid_until: date | None = None
    notes: str | None = None
    created_by_user_id: str
    created_at: datetime


class QuoteOut(BaseModel):
    id: str
    rfq_id: str
    buyer_organization_id: str
    seller_organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    current_version: int
    quantity: DecStr
    unit: str
    unit_price: DecStr
    total_amount: DecStr
    currency_code: str
    incoterm: str | None = None
    valid_until: date | None = None
    notes: str | None = None
    status: str
    accepted_at: datetime | None = None
    rejection_reason: str | None = None
    versions: list[QuoteVersionOut] | None = None
    created_at: datetime
    updated_at: datetime


class QuoteAcceptResponse(BaseModel):
    quote: QuoteOut
    order: OrderOut
    already_accepted: bool
