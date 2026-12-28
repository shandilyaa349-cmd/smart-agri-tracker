from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import new_id, utcnow


class PooledLot(Base):
    __tablename__ = "pooled_lots"
    __table_args__ = (
        CheckConstraint("total_quantity >= 0", name="pooled_total_qty_nonneg"),
        CheckConstraint("unit IN ('kg', 'mt', 'crate', 'box')", name="pooled_unit_valid"),
        CheckConstraint(
            "status IN ('open', 'locked', 'allocated', 'fulfilled', 'cancelled')",
            name="pooled_status_valid",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    crop_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    variety: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category_slug: Mapped[str] = mapped_column(String(80), nullable=False, default="other")
    grade: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="mt")

    target_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    total_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), nullable=False, default=Decimal("0")
    )
    target_price_per_unit: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")

    origin_country: Mapped[str] = mapped_column(String(2), nullable=False, default="IN")
    origin_region: Mapped[str | None] = mapped_column(String(120), nullable=True)
    harvest_window_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    harvest_window_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open", index=True)
    moderation_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review"
    )
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    contributions = relationship("LotContribution", back_populates="pooled_lot")


class LotContribution(Base):
    __tablename__ = "lot_contributions"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="contribution_qty_pos"),
        CheckConstraint("consent_given = true", name="contribution_consent_required"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    pooled_lot_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("pooled_lots.id", ondelete="CASCADE"), nullable=False, index=True
    )
    lot_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("crop_lots.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    contributor_organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    recorded_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    consent_given: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    agreed_farmer_rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    pooled_lot = relationship("PooledLot", back_populates="contributions")
