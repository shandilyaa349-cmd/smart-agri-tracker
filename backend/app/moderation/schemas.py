from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

ReportTargetType = Literal["listing", "rfq", "message", "user", "organization"]
ReportReason = Literal["spam", "fraud", "inappropriate", "misleading_claim", "harassment", "other"]


class ReportCreate(BaseModel):
    target_type: ReportTargetType
    target_id: str = Field(min_length=1, max_length=64)
    reason: ReportReason
    details: str | None = Field(default=None, max_length=2000)


class ReportOut(BaseModel):
    id: str
    reporter_user_id: str
    target_type: str
    target_id: str
    reason: str
    details: str | None = None
    status: str
    resolution_notes: str | None = None
    resolved_at: datetime | None = None
    created_at: datetime


class BlockCreate(BaseModel):
    blocked_user_id: str
    reason: str | None = Field(default=None, max_length=240)


class BlockOut(BaseModel):
    id: str
    blocker_user_id: str
    blocked_user_id: str
    reason: str | None = None
    created_at: datetime
