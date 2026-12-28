from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

UnitType = Literal["kg", "mt", "crate", "box"]


class RFQCreate(BaseModel):
    organization_id: str
    title: str | None = Field(default=None, max_length=200)
    crop_name: str = Field(min_length=2, max_length=120)
    category_slug: str = Field(default="other", max_length=80)
    variety: str | None = Field(default=None, max_length=120)
    grade_required: str = Field(default="any", max_length=60)
    quantity_required: Decimal = Field(gt=0)
    unit: UnitType = "mt"
    target_price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str = Field(default="USD", min_length=3, max_length=3)
    origin_country_preference: str | None = Field(default=None, min_length=2, max_length=2)
    destination_country: str = Field(min_length=2, max_length=2)
    delivery_window_start: date | None = None
    delivery_window_end: date | None = None
    packaging_notes: str | None = Field(default=None, max_length=1000)
    description: str | None = Field(default=None, max_length=3000)


class RFQUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    grade_required: str | None = Field(default=None, max_length=60)
    quantity_required: Decimal | None = Field(default=None, gt=0)
    target_price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str | None = Field(default=None, min_length=3, max_length=3)
    delivery_window_start: date | None = None
    delivery_window_end: date | None = None
    packaging_notes: str | None = Field(default=None, max_length=1000)
    description: str | None = Field(default=None, max_length=3000)


class RFQOut(BaseModel):
    id: str
    buyer_organization_id: str
    buyer_name: str | None = None
    title: str
    crop_name: str
    category_slug: str
    variety: str | None = None
    grade_required: str
    quantity_required: DecStr
    unit: str
    target_price_per_unit: DecStr | None = None
    currency_code: str
    origin_country_preference: str | None = None
    destination_country: str
    delivery_window_start: date | None = None
    delivery_window_end: date | None = None
    packaging_notes: str | None = None
    description: str | None = None
    status: str
    moderation_status: str
    moderation_notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class RFQListResponse(BaseModel):
    items: list[RFQOut]
    total: int
    limit: int
    offset: int
