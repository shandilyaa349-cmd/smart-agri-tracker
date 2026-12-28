from __future__ import annotations

from pydantic import BaseModel

from app.core.types import DecStr


class RfqMatchCandidate(BaseModel):
    listing_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    seller_organization_id: str
    seller_name: str
    title: str
    crop_name: str
    variety: str | None = None
    grade: str
    available_quantity: DecStr
    unit: str
    price_per_unit: DecStr | None = None
    currency_code: str
    origin_country: str
    score: int
    reasons: list[str]
    missing_info: list[str]
    limitations: list[str]


class RfqMatchResponse(BaseModel):
    rfq_id: str
    engine: str = "deterministic-rule-v1"
    ai_used: bool = False
    matches: list[RfqMatchCandidate]


class LotMatchCandidate(BaseModel):
    rfq_id: str
    buyer_organization_id: str
    buyer_name: str
    title: str
    crop_name: str
    variety: str | None = None
    grade_required: str
    quantity_required: DecStr
    unit: str
    target_price_per_unit: DecStr | None = None
    currency_code: str
    destination_country: str
    score: int
    reasons: list[str]
    missing_info: list[str]
    limitations: list[str]


class LotMatchResponse(BaseModel):
    lot_id: str
    engine: str = "deterministic-rule-v1"
    ai_used: bool = False
    matches: list[LotMatchCandidate]
