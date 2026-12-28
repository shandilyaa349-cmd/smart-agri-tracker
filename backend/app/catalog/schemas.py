from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

UnitType = Literal["kg", "mt", "crate", "box"]


class CropCategoryOut(BaseModel):
    id: str
    slug: str
    name: str
    hs_code: str | None = None
    description: str | None = None


class CropVarietyOut(BaseModel):
    id: str
    category_id: str
    slug: str
    name: str
    standard_grades: str | None = None


class ListingCreate(BaseModel):
    seller_organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    title: str = Field(min_length=3, max_length=200)
    crop_name: str = Field(min_length=2, max_length=120)
    variety: str | None = Field(default=None, max_length=120)
    category_slug: str = Field(default="other", max_length=80)
    grade: str = Field(min_length=1, max_length=60)
    available_quantity: Decimal = Field(gt=0)
    min_order_quantity: Decimal | None = Field(default=None, gt=0)
    unit: UnitType = "mt"
    price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)
    origin_country: str = Field(default="IN", min_length=2, max_length=2)
    origin_region: str | None = Field(default=None, max_length=120)
    packaging: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=3000)


class ListingOut(BaseModel):
    id: str
    seller_organization_id: str
    seller_name: str | None = None
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    title: str
    crop_name: str
    variety: str | None = None
    category_slug: str
    grade: str
    available_quantity: DecStr
    min_order_quantity: DecStr | None = None
    unit: str
    price_per_unit: DecStr | None = None
    currency_code: str
    origin_country: str
    origin_region: str | None = None
    packaging: str | None = None
    description: str | None = None
    status: str
    moderation_status: str
    moderation_notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class ListingListResponse(BaseModel):
    items: list[ListingOut]
    total: int
    limit: int
    offset: int
