from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field

OrgType = Literal["farm", "fpo", "buyer", "exporter"]
MemberRole = Literal["farmer", "fpo_manager", "buyer", "exporter"]


class UpdateMeRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=40)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    org_type: OrgType
    country_code: str = Field(default="IN", min_length=2, max_length=2)
    state_region: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    member_role: MemberRole | None = None


class OrganizationOut(BaseModel):
    id: str
    name: str
    org_type: str
    country_code: str
    state_region: str | None = None
    district: str | None = None
    description: str | None = None
    verification_status: str
    is_synthetic: bool = False
    created_at: datetime


class AddMemberRequest(BaseModel):
    email: EmailStr
    role: MemberRole


class OrganizationMemberOut(BaseModel):
    id: str
    user_id: str
    organization_id: str
    full_name: str
    email: str
    role: str
    created_at: datetime


class OrgInviteCreate(BaseModel):
    email: EmailStr
    role: MemberRole


class OrgInviteResponse(BaseModel):
    status: str
    adapter: str
    message: str
    dev_token: str | None = None


class OrgInviteOut(BaseModel):
    id: str
    organization_id: str
    organization_name: str | None = None
    email: str
    role: str
    expires_at: datetime
    accepted_at: datetime | None = None
    created_at: datetime


class OrgInviteAcceptRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
