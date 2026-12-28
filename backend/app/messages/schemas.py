from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class ConversationCreate(BaseModel):
    participant_user_id: str | None = None
    participant_org_id: str | None = None
    subject: str | None = Field(default=None, max_length=200)
    listing_id: str | None = None
    rfq_id: str | None = None
    initial_message: str | None = Field(default=None, min_length=1, max_length=4000)


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    sender_user_id: str
    body: str
    created_at: datetime


class ConversationOut(BaseModel):
    id: str
    subject: str | None = None
    listing_id: str | None = None
    rfq_id: str | None = None
    participant_user_ids: list[str]
    last_message_preview: str | None = None
    created_at: datetime
    updated_at: datetime
