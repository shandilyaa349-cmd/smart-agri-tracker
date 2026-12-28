from __future__ import annotations

from datetime import datetime
from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.types import new_id, utcnow


class DocumentRecord(Base):
    """Document metadata only; never generates or implies fake government certificates."""

    __tablename__ = "document_records"
    __table_args__ = (
        CheckConstraint(
            "entity_type IN ('lot', 'pooled_lot', 'order', 'organization', 'rfq')",
            name="doc_entity_type_valid",
        ),
        CheckConstraint(
            "verification_status IN ('unverified_user_upload', 'reviewed_internal', 'rejected')",
            name="doc_verification_valid",
        ),
        CheckConstraint("size_bytes >= 0", name="doc_size_nonneg"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    uploaded_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)

    doc_type: Mapped[str] = mapped_column(String(80), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    storage_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Always defaults to unverified_user_upload; no fake official certificates
    verification_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="unverified_user_upload"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
