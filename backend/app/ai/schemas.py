from __future__ import annotations

from decimal import Decimal
from typing import Any
from pydantic import BaseModel, Field


class CropDraftRequest(BaseModel):
    text: str = Field(min_length=3, max_length=2000)
    default_country: str = Field(default="IN", min_length=2, max_length=2)


class RfqAssistRequest(BaseModel):
    text: str = Field(min_length=3, max_length=2000)
    default_destination: str = Field(default="AE", min_length=2, max_length=2)


class MatchExplainRequest(BaseModel):
    rfq_id: str
    listing_id: str | None = None


class ResearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=300)
    category: str | None = None


class ComplianceChecklistRequest(BaseModel):
    crop_name: str = Field(min_length=2, max_length=120)
    origin_country: str = Field(default="IN", min_length=2, max_length=2)
    destination_country: str = Field(default="AE", min_length=2, max_length=2)


class LandedCostRequest(BaseModel):
    quantity: Decimal = Field(gt=0)
    unit: str = Field(default="mt", max_length=20)
    fob_unit_price: Decimal = Field(ge=0)
    currency_code: str = Field(default="USD", min_length=3, max_length=3)
    freight_total: Decimal = Field(default=Decimal("0"), ge=0)
    insurance_total: Decimal = Field(default=Decimal("0"), ge=0)
    packhouse_total: Decimal = Field(default=Decimal("0"), ge=0)
    inspection_total: Decimal = Field(default=Decimal("0"), ge=0)
    port_handling_total: Decimal = Field(default=Decimal("0"), ge=0)
    duty_pct: Decimal = Field(default=Decimal("0"), ge=0, le=200)
    other_fees_total: Decimal = Field(default=Decimal("0"), ge=0)


class MessageDraftRequest(BaseModel):
    purpose: str = Field(default="inquiry", max_length=80)
    recipient_name: str | None = Field(default=None, max_length=160)
    crop_name: str | None = Field(default=None, max_length=120)
    quantity: Decimal | None = Field(default=None, gt=0)
    unit: str | None = Field(default="mt", max_length=20)
    price_per_unit: Decimal | None = Field(default=None, ge=0)
    currency_code: str | None = Field(default="USD", max_length=3)
    notes: str | None = Field(default=None, max_length=1000)


class ReportRequest(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    order_id: str | None = None
    pooled_lot_id: str | None = None
    items: list[dict[str, Any]] | None = None
