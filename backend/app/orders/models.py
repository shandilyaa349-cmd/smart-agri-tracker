from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.types import new_id, utcnow


class Order(Base):
    """Manual trade status record only.

    Does NOT represent escrow, payment custody, or automated settlement.
    """

    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="order_qty_pos"),
        CheckConstraint(
            "status IN ('confirmed', 'documents_pending', 'ready_for_shipment', 'dispatched', 'delivered', 'reconciled', 'disputed', 'cancelled')",
            name="order_status_valid",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    # Unique FK ensures a single quote can create at most one Order atomically.
    quote_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("quotes.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
        index=True,
    )
    rfq_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("buyer_rfqs.id", ondelete="RESTRICT"), nullable=False
    )
    buyer_organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    seller_organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    lot_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("crop_lots.id", ondelete="SET NULL"), nullable=True
    )
    pooled_lot_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("pooled_lots.id", ondelete="SET NULL"), nullable=True
    )

    crop_name: Mapped[str] = mapped_column(String(120), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    unit: Mapped[str] = mapped_column(String(20), nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    incoterm: Mapped[str | None] = mapped_column(String(20), nullable=True)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="confirmed", index=True)
    is_escrow: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    payment_record_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="manual_unverified"
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    events = relationship(
        "OrderStatusEvent", back_populates="order", order_by="OrderStatusEvent.created_at"
    )


class OrderStatusEvent(Base):
    __tablename__ = "order_status_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    actor_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    from_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="manual_record")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    order = relationship("Order", back_populates="events")
