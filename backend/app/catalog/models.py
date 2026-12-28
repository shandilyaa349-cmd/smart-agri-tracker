from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    CheckConstraint,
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


class CropCategory(Base):
    __tablename__ = "crop_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    hs_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    varieties = relationship("CropVariety", back_populates="category")


class CropVariety(Base):
    __tablename__ = "crop_varieties"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    category_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("crop_categories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    standard_grades: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    category = relationship("CropCategory", back_populates="varieties")


class ProductListing(Base):
    __tablename__ = "product_listings"
    __table_args__ = (
        CheckConstraint("available_quantity >= 0", name="listing_qty_nonneg"),
        CheckConstraint(
            "moderation_status IN ('pending_review', 'approved', 'rejected', 'suspended')",
            name="listing_moderation_valid",
        ),
        CheckConstraint(
            "status IN ('draft', 'published', 'paused', 'sold_out', 'archived')",
            name="listing_status_valid",
        ),
        Index("ix_product_listings_public_search", "moderation_status", "status", "category_slug"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    seller_organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    lot_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("crop_lots.id", ondelete="SET NULL"), nullable=True, index=True
    )
    pooled_lot_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("pooled_lots.id", ondelete="SET NULL"), nullable=True, index=True
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    crop_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    variety: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category_slug: Mapped[str] = mapped_column(String(80), nullable=False, default="other", index=True)
    grade: Mapped[str] = mapped_column(String(60), nullable=False, index=True)

    available_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    min_order_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="mt")
    price_per_unit: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")

    origin_country: Mapped[str] = mapped_column(String(2), nullable=False, default="IN", index=True)
    origin_region: Mapped[str | None] = mapped_column(String(120), nullable=True)
    packaging: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    harvest_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expiry_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    status: Mapped[str] = mapped_column(String(32), default="published", nullable=False, index=True)
    moderation_status: Mapped[str] = mapped_column(
        String(32), default="pending_review", nullable=False, index=True
    )
    moderation_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
