from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field

PublicRole = Literal["farmer", "buyer", "fpo_manager", "exporter"]


class OrgSummary(BaseModel):
    id: str
    name: str
    org_type: str
    role: str
    country_code: str
    state_region: str | None = None
    verification_status: str


class UserProfile(BaseModel):
    id: str
    email: str
    full_name: str
    phone: str | None = None
    country_code: str
    is_active: bool
    is_synthetic: bool = False
    email_verified: bool = False
    email_verified_at: datetime | None = None
    mfa_enabled: bool = False
    roles: list[str]
    organizations: list[OrgSummary]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    role: PublicRole = "farmer"
    organization_name: str | None = Field(default=None, max_length=200)
    country_code: str = Field(default="IN", min_length=2, max_length=2)
    phone: str | None = Field(default=None, max_length=40)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=10)


class LogoutRequest(BaseModel):
    refresh_token: str | None = None


class DeleteAccountRequest(BaseModel):
    confirm: Literal["DELETE"]
    password: str | None = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    status: str
    adapter: str = "local_dev_no_smtp"
    message: str
    dev_token: str | None = None


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str | None = Field(default=None, min_length=16, max_length=256)


class VerifyEmailResponse(BaseModel):
    status: str
    adapter: str = "local_dev_no_smtp"
    verified: bool
    message: str
    dev_token: str | None = None


class MfaSetupResponse(BaseModel):
    secret: str
    otpauth_uri: str
    issuer: str = "Farmer-to-World"
    mfa_enabled: bool = False


class MfaCodeRequest(BaseModel):
    code: str = Field(min_length=6, max_length=10)


class MfaStatusResponse(BaseModel):
    status: str
    mfa_enabled: bool


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfile


class StatusResponse(BaseModel):
    status: str
    anonymized_user_id: str | None = None
