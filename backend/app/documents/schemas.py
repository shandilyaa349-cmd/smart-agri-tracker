from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

DocEntityType = Literal["lot", "pooled_lot", "order", "organization", "rfq"]


class DocumentCreate(BaseModel):
    organization_id: str
    entity_type: DocEntityType
    entity_id: str
    doc_type: str = Field(min_length=2, max_length=80)
    filename: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(min_length=3, max_length=120)
    size_bytes: int = Field(ge=0)
    storage_key: str | None = Field(default=None, max_length=500)
    sha256: str | None = Field(default=None, max_length=64)
    notes: str | None = Field(default=None, max_length=1000)


class DocumentOut(BaseModel):
    id: str
    organization_id: str
    entity_type: str
    entity_id: str
    doc_type: str
    filename: str
    mime_type: str
    size_bytes: int
    storage_key: str | None = None
    sha256: str | None = None
    notes: str | None = None
    verification_status: str
    created_at: datetime
