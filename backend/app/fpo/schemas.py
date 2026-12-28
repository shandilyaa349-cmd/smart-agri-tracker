from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

UnitType = Literal["kg", "mt", "crate", "box"]


class PooledLotCreate(BaseModel):
    organization_id: str
    title: str = Field(min_length=3, max_length=200)
    crop_name: str = Field(min_length=2, max_length=120)
    variety: str | None = Field(default=None, max_length=120)
    category_slug: str = Field(default="other", max_length=80)
    grade: str = Field(min_length=1, max_length=60)
    unit: UnitType = "mt"
    target_quantity: Decimal | None = Field(default=None, gt=0)
    target_price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)
    origin_country: str = Field(default="IN", min_length=2, max_length=2)
    origin_region: str | None = Field(default=None, max_length=120)
    harvest_window_start: date | None = None
    harvest_window_end: date | None = None
    description: str | None = Field(default=None, max_length=3000)


class ContributionCreate(BaseModel):
    lot_id: str
    quantity: Decimal = Field(gt=0)
    consent_given: bool
    agreed_farmer_rate: Decimal | None = Field(default=None, ge=0)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)


class ContributionOut(BaseModel):
    id: str
    pooled_lot_id: str
    lot_id: str
    contributor_organization_id: str
    quantity: DecStr
    unit: str
    consent_given: bool
    consent_recorded_at: datetime
    agreed_farmer_rate: DecStr | None = None
    currency_code: str
    status: str
    created_at: datetime


class PooledLotOut(BaseModel):
    id: str
    organization_id: str
    title: str
    crop_name: str
    variety: str | None = None
    category_slug: str
    grade: str
    unit: str
    target_quantity: DecStr | None = None
    total_quantity: DecStr
    target_price_per_unit: DecStr | None = None
    currency_code: str
    origin_country: str
    origin_region: str | None = None
    harvest_window_start: date | None = None
    harvest_window_end: date | None = None
    description: str | None = None
    status: str
    moderation_status: str
    contribution_count: int = 0
    contributions: list[ContributionOut] | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime
