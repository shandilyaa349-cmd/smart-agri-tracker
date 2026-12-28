from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field

from app.core.types import DecStr

SETTLEMENT_CUSTODY_NOTICE = (
    "Manual reconciliation record only. Farmer-to-World does not hold funds, "
    "process payments, or provide escrow."
)


class SupplierPublicOut(BaseModel):
    id: str
    name: str
    org_type: str
    country_code: str
    state_region: str | None = None
    verification_status: str
    listing_count: int = 0
    is_synthetic: bool = False


class SupplierListResponse(BaseModel):
    items: list[SupplierPublicOut]
    total: int
    limit: int
    offset: int


class SampleCreate(BaseModel):
    rfq_id: str | None = None
    listing_id: str | None = None
    buyer_organization_id: str
    seller_organization_id: str
    quantity: Decimal = Field(gt=0)
    unit: Literal["kg", "mt", "crate", "box"] = "kg"
    notes: str | None = Field(default=None, max_length=1000)


class SampleUpdate(BaseModel):
    status: Literal["requested", "accepted", "dispatched", "received", "rejected"]
    notes: str | None = Field(default=None, max_length=1000)


class SampleOut(BaseModel):
    id: str
    rfq_id: str | None = None
    listing_id: str | None = None
    buyer_organization_id: str
    seller_organization_id: str
    quantity: DecStr
    unit: str
    status: str
    notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class VerificationCreate(BaseModel):
    entity_type: Literal["organization", "lot", "pooled_lot", "rfq", "listing", "document"]
    entity_id: str
    check_type: str = Field(min_length=2, max_length=80)
    source_name: str = Field(min_length=2, max_length=160)
    source_url: str | None = Field(default=None, max_length=500)
    scope: str = Field(min_length=2, max_length=200)
    outcome: Literal["pending", "verified", "failed", "expired"] = "pending"
    checked_at: datetime | None = None
    expires_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=1500)


class VerificationOut(BaseModel):
    id: str
    entity_type: str
    entity_id: str
    check_type: str
    source_name: str
    source_url: str | None = None
    scope: str
    outcome: str
    checked_at: datetime
    expires_at: datetime | None = None
    is_official_government_endorsement: bool = False
    notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime


class ShipmentCreate(BaseModel):
    order_id: str
    milestone: str = Field(min_length=2, max_length=120)
    location: str | None = Field(default=None, max_length=200)
    event_time: datetime | None = None
    carrier_note: str | None = Field(default=None, max_length=1000)


class ShipmentOut(BaseModel):
    id: str
    order_id: str
    milestone: str
    location: str | None = None
    event_time: datetime
    carrier_note: str | None = None
    source: str = "manual_record"
    is_verified_live: bool = False
    created_at: datetime


class DisputeCreate(BaseModel):
    order_id: str
    reason: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=5, max_length=3000)


class DisputeUpdate(BaseModel):
    status: Literal["open", "under_review", "resolved", "closed"]
    resolution_notes: str | None = Field(default=None, max_length=2000)


class DisputeOut(BaseModel):
    id: str
    order_id: str
    opened_by_user_id: str
    reason: str
    description: str
    status: str
    resolution_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class NotificationOut(BaseModel):
    id: str
    title: str
    body: str
    category: str
    entity_type: str | None = None
    entity_id: str | None = None
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime


class SourceCreate(BaseModel):
    code: str = Field(min_length=2, max_length=60)
    name: str = Field(min_length=2, max_length=200)
    url: str = Field(min_length=8, max_length=500)
    category: str = Field(min_length=2, max_length=60)
    country_scope: str = Field(default="IN", max_length=40)
    description: str = Field(min_length=5, max_length=2000)
    last_reviewed_at: datetime | None = None


class SourceOut(BaseModel):
    id: str
    code: str
    name: str
    url: str
    category: str
    country_scope: str
    description: str
    last_reviewed_at: datetime | None = None
    created_at: datetime


class CollectionCreate(BaseModel):
    organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    center_name: str = Field(min_length=2, max_length=200)
    measured_weight: Decimal = Field(gt=0)
    unit: Literal["kg", "mt", "crate", "box"] = "kg"
    moisture_pct: Decimal | None = Field(default=None, ge=0, le=100)
    crate_count: int | None = Field(default=None, ge=0)
    collected_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=1500)


class CollectionOut(BaseModel):
    id: str
    organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    center_name: str
    measured_weight: DecStr
    unit: str
    moisture_pct: DecStr | None = None
    crate_count: int | None = None
    collected_at: datetime
    notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime


class InspectionCreate(BaseModel):
    organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    collection_id: str | None = None
    inspector_name: str = Field(min_length=2, max_length=160)
    grade_assigned: str = Field(min_length=1, max_length=60)
    passed: bool = True
    defect_notes: str | None = Field(default=None, max_length=1500)
    inspected_at: datetime | None = None


class InspectionOut(BaseModel):
    id: str
    organization_id: str
    lot_id: str | None = None
    pooled_lot_id: str | None = None
    collection_id: str | None = None
    inspector_name: str
    grade_assigned: str
    passed: bool
    defect_notes: str | None = None
    inspected_at: datetime
    is_synthetic: bool = False
    created_at: datetime


class PartnerJobCreate(BaseModel):
    organization_id: str
    order_id: str | None = None
    job_type: Literal["freight", "warehouse", "lab_inspection", "packhouse"]
    provider_name: str = Field(min_length=2, max_length=200)
    status: Literal["requested", "quoted", "scheduled", "in_progress", "completed", "cancelled"] = "requested"
    scheduled_date: date | None = None
    notes: str | None = Field(default=None, max_length=1500)


class PartnerJobOut(BaseModel):
    id: str
    organization_id: str
    order_id: str | None = None
    job_type: str
    provider_name: str
    status: str
    scheduled_date: date | None = None
    notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime
    updated_at: datetime


class SettlementCreate(BaseModel):
    recipient_organization_id: str
    accepted_quantity: Decimal = Field(ge=0)
    unit: Literal["kg", "mt", "crate", "box"] = "mt"
    agreed_rate: Decimal = Field(ge=0)
    disclosed_deductions: Decimal = Field(default=Decimal("0"), ge=0)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)
    payment_status: Literal["pending_manual", "scheduled_offline", "recorded_paid", "disputed"] = "pending_manual"
    notes: str | None = Field(default=None, max_length=1500)


class SettlementOut(BaseModel):
    id: str
    order_id: str
    recipient_organization_id: str
    accepted_quantity: DecStr
    unit: str
    agreed_rate: DecStr
    gross_amount: DecStr
    disclosed_deductions: DecStr
    net_amount: DecStr
    currency_code: str
    payment_status: str
    is_escrow: bool = False
    payment_custody_notice: str = SETTLEMENT_CUSTODY_NOTICE
    notes: str | None = None
    is_synthetic: bool = False
    created_at: datetime


class SavedSupplierCreate(BaseModel):
    supplier_organization_id: str
    notes: str | None = Field(default=None, max_length=500)


class SavedSupplierOut(BaseModel):
    id: str
    supplier_organization_id: str
    supplier_name: str | None = None
    country_code: str | None = None
    org_type: str | None = None
    notes: str | None = None
    created_at: datetime


class SavedSearchCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    query: str | None = Field(default=None, max_length=200)
    category_slug: str | None = Field(default=None, max_length=80)
    grade: str | None = Field(default=None, max_length=60)
    origin_country: str | None = Field(default=None, min_length=2, max_length=2)
    destination_country: str | None = Field(default=None, min_length=2, max_length=2)
    max_price: Decimal | None = Field(default=None, ge=0)
    currency_code: str | None = Field(default=None, min_length=3, max_length=3)
    alert_enabled: bool = True


class SavedSearchOut(BaseModel):
    id: str
    name: str
    query: str | None = None
    category_slug: str | None = None
    grade: str | None = None
    origin_country: str | None = None
    destination_country: str | None = None
    max_price: DecStr | None = None
    currency_code: str | None = None
    alert_enabled: bool
    created_at: datetime


class IntegrationStatusOut(BaseModel):
    email: dict
    storage: dict
    rate_limit: dict
    ai: dict
    payments: dict
    database: dict
