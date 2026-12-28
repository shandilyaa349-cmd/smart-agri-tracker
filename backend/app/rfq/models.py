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
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.types import new_id, utcnow


class BuyerRFQ(Base):
    __tablename__ = "buyer_rfqs"
    __table_args__ = (
        CheckConstraint("quantity_required > 0", name="rfq_qty_pos"),
        CheckConstraint("unit IN ('kg', 'mt', 'crate', 'box')", name="rfq_unit_valid"),
        CheckConstraint(
            "status IN ('draft', 'open', 'quotes_received', 'fulfilled', 'expired', 'cancelled')",
            name="rfq_status_valid",
        ),
        CheckConstraint(
            "moderation_status IN ('pending_review', 'approved', 'rejected', 'suspended')",
            name="rfq_moderation_valid",
        ),
        Index("ix_rfqs_public_search", "moderation_status", "status", "destination_country"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    buyer_organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    crop_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    category_slug: Mapped[str] = mapped_column(String(80), nullable=False, default="other", index=True)
    variety: Mapped[str | None] = mapped_column(String(120), nullable=True)
    grade_required: Mapped[str] = mapped_column(String(60), nullable=False, default="any", index=True)

    quantity_required: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="mt")
    target_price_per_unit: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")

    origin_country_preference: Mapped[str | None] = mapped_column(String(2), nullable=True)
    destination_country: Mapped[str] = mapped_column(String(2), nullable=False, index=True)
    delivery_window_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    delivery_window_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    packaging_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open", index=True)
    moderation_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending_review", index=True
    )
    moderation_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
