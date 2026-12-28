from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import new_id, utcnow


class Farm(Base):
    __tablename__ = "farms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    country_code: Mapped[str] = mapped_column(String(2), default="IN", nullable=False)
    state_region: Mapped[str | None] = mapped_column(String(120), nullable=True)
    district: Mapped[str | None] = mapped_column(String(120), nullable=True)
    area_hectares: Mapped[Decimal | None] = mapped_column(Numeric(12, 4), nullable=True)
    primary_crops: Mapped[str | None] = mapped_column(String(300), nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    lots = relationship("CropLot", back_populates="farm")


class CropLot(Base):
    __tablename__ = "crop_lots"
    __table_args__ = (
        CheckConstraint("quantity_total >= 0", name="lot_qty_total_nonneg"),
        CheckConstraint("quantity_available >= 0", name="lot_qty_avail_nonneg"),
        CheckConstraint("quantity_reserved >= 0", name="lot_qty_res_nonneg"),
        CheckConstraint("unit IN ('kg', 'mt', 'crate', 'box')", name="lot_unit_valid"),
        CheckConstraint(
            "status IN ('draft', 'review', 'published', 'reserved', 'allocated', 'fulfilled', 'expired', 'cancelled')",
            name="lot_status_valid",
        ),
        Index("ix_crop_lots_org_status", "organization_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    farm_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("farms.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    crop_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    variety: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category_slug: Mapped[str] = mapped_column(String(80), nullable=False, default="other", index=True)
    grade: Mapped[str] = mapped_column(String(60), nullable=False, index=True)

    quantity_total: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    quantity_available: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    quantity_reserved: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), nullable=False, default=Decimal("0")
    )
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="mt")
    price_per_unit: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")

    harvest_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    origin_country: Mapped[str] = mapped_column(String(2), nullable=False, default="IN")
    origin_region: Mapped[str | None] = mapped_column(String(120), nullable=True)
    packaging: Mapped[str | None] = mapped_column(String(200), nullable=True)
    min_order_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)
    moderation_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review"
    )
    client_draft_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    farm = relationship("Farm", back_populates="lots")
    ledger_entries = relationship("InventoryLedgerEntry", back_populates="lot")


class InventoryLedgerEntry(Base):
    """Immutable append-only stock quantity ledger."""

    __tablename__ = "inventory_ledger_entries"
    __table_args__ = (
        CheckConstraint(
            "entry_type IN ('initial', 'adjustment', 'pool_allocation', 'pool_release', 'order_allocation', 'expiry', 'cancellation')",
            name="ledger_entry_type_valid",
        ),
        Index("ix_ledger_lot_created", "lot_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    lot_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("crop_lots.id", ondelete="CASCADE"), nullable=False, index=True
    )
    actor_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    entry_type: Mapped[str] = mapped_column(String(32), nullable=False)
    quantity_delta: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    balance_after: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    reference_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    reference_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    lot = relationship("CropLot", back_populates="ledger_entries")
