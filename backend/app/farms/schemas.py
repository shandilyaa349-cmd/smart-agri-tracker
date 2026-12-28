from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

UnitType = Literal["kg", "mt", "crate", "box"]


class FarmCreate(BaseModel):
    organization_id: str
    name: str = Field(min_length=2, max_length=160)
    country_code: str = Field(default="IN", min_length=2, max_length=2)
    state_region: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    area_hectares: Decimal | None = Field(default=None, gt=0)
    primary_crops: str | None = Field(default=None, max_length=300)


class FarmUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    state_region: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    area_hectares: Decimal | None = Field(default=None, gt=0)
    primary_crops: str | None = Field(default=None, max_length=300)


class FarmOut(BaseModel):
    id: str
    organization_id: str
    name: str
    country_code: str
    state_region: str | None = None
    district: str | None = None
    area_hectares: DecStr | None = None
    primary_crops: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class LotCreate(BaseModel):
    organization_id: str
    farm_id: str | None = None
    crop_name: str = Field(min_length=2, max_length=120)
    variety: str | None = Field(default=None, max_length=120)
    category_slug: str = Field(default="other", max_length=80)
    grade: str = Field(min_length=1, max_length=60)
    quantity_total: Decimal = Field(gt=0)
    unit: UnitType = "mt"
    price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)
    harvest_date: date | None = None
    expiry_date: date | None = None
    origin_country: str = Field(default="IN", min_length=2, max_length=2)
    origin_region: str | None = Field(default=None, max_length=120)
    packaging: str | None = Field(default=None, max_length=200)
    min_order_quantity: Decimal | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=3000)
    client_draft_id: str | None = Field(default=None, max_length=100)


class LotUpdate(BaseModel):
    variety: str | None = Field(default=None, max_length=120)
    grade: str | None = Field(default=None, max_length=60)
    quantity_adjustment: Decimal | None = None
    adjustment_note: str | None = Field(default=None, max_length=300)
    price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str | None = Field(default=None, min_length=3, max_length=3)
    harvest_date: date | None = None
    expiry_date: date | None = None
    packaging: str | None = Field(default=None, max_length=200)
    min_order_quantity: Decimal | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=3000)


class LotOut(BaseModel):
    id: str
    organization_id: str
    farm_id: str | None = None
    crop_name: str
    variety: str | None = None
    category_slug: str
    grade: str
    quantity_total: DecStr
    quantity_available: DecStr
    quantity_reserved: DecStr
    unit: str
    price_per_unit: DecStr | None = None
    currency_code: str
    harvest_date: date | None = None
    expiry_date: date | None = None
    origin_country: str
    origin_region: str | None = None
    packaging: str | None = None
    min_order_quantity: DecStr | None = None
    description: str | None = None
    status: str
    moderation_status: str
    client_draft_id: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class LedgerEntryOut(BaseModel):
    id: str
    lot_id: str
    actor_user_id: str
    entry_type: str
    quantity_delta: DecStr
    balance_after: DecStr
    unit: str
    reference_type: str | None = None
    reference_id: str | None = None
    note: str | None = None
    created_at: datetime
