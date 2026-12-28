from __future__ import annotations

import secrets
from datetime import timedelta, timezone
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.accounts.models import Organization, OrganizationMembership
from app.auth.models import EmailVerificationToken, PasswordResetToken, RefreshToken, User
from app.auth.schemas import (
    DeleteAccountRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LogoutRequest,
    MfaCodeRequest,
    MfaSetupResponse,
    MfaStatusResponse,
    OrgSummary,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    StatusResponse,
    TokenResponse,
    UserProfile,
    VerifyEmailRequest,
    VerifyEmailResponse,
)
from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, get_optional_user, get_user_roles, record_audit
from app.core.email import send_email
from app.core.errors import bad_request, conflict
from app.core.mfa import (
    build_otpauth_uri,
    decrypt_secret,
    encrypt_secret,
    generate_totp_secret,
    verify_totp,
)
from app.core.rate_limit import enforce_auth_rate_limit
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.core.types import utcnow

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

_ROLE_TO_ORG_TYPE = {
    "farmer": "farm",
    "fpo_manager": "fpo",
    "buyer": "buyer",
    "exporter": "exporter",
}


def build_user_profile(db: Session, user: User) -> UserProfile:
    rows = db.execute(
        select(Organization, OrganizationMembership.role)
        .join(OrganizationMembership, OrganizationMembership.organization_id == Organization.id)
        .where(OrganizationMembership.user_id == user.id)
        .order_by(Organization.name.asc())
    ).all()
    orgs = [
        OrgSummary(
            id=org.id,
            name=org.name,
            org_type=org.org_type,
            role=role,
            country_code=org.country_code,
            state_region=org.state_region,
            verification_status=org.verification_status,
        )
        for org, role in rows
    ]
    return UserProfile(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        country_code=user.country_code,
        is_active=user.is_active,
        is_synthetic=user.is_synthetic,
        email_verified=user.email_verified,
        email_verified_at=user.email_verified_at,
        mfa_enabled=user.mfa_enabled,
        roles=get_user_roles(db, user),
        organizations=orgs,
    )


def _issue_token_pair(
    db: Session,
    user: User,
    request: Request | None = None,
    family_id: str | None = None,
) -> tuple[TokenResponse, str]:
    roles = get_user_roles(db, user)
    access_token, expires_in = create_access_token(user.id, roles=roles)
    refresh_token, jti, expires_at = create_refresh_token(user.id, family_id=family_id)
    payload = decode_token(refresh_token, expected_type="refresh")
    db.add(
        RefreshToken(
            user_id=user.id,
            jti=jti,
            family_id=payload["fam"],
            token_hash=hash_token(refresh_token),
            expires_at=expires_at,
            user_agent=request.headers.get("user-agent") if request else None,
        )
    )
    return (
        TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            expires_in=expires_in,
            user=build_user_profile(db, user),
        ),
        jti,
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_auth_rate_limit("register"))],
)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise conflict("An account with this email already exists.")

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        country_code=payload.country_code.upper(),
        is_active=True,
        is_deleted=False,
        is_moderator=False,
        is_admin=False,
    )
    db.add(user)
    db.flush()

    org_name = (payload.organization_name or f"{user.full_name} ({payload.role})").strip()
    org = Organization(
        name=org_name,
        org_type=_ROLE_TO_ORG_TYPE[payload.role],
        country_code=user.country_code,
        verification_status="unverified",
    )
    db.add(org)
    db.flush()

    db.add(
        OrganizationMembership(
            user_id=user.id,
            organization_id=org.id,
            role=payload.role,
            is_primary=True,
        )
    )
    db.flush()

    token_resp, _ = _issue_token_pair(db, user, request=request)
    record_audit(
        db,
        actor_user_id=user.id,
        action="user.registered",
        entity_type="user",
        entity_id=user.id,
        summary=f"Registered user with initial role '{payload.role}'.",
    )
    db.commit()
    return token_resp


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(enforce_auth_rate_limit("login"))],
)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or user.is_deleted or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token_resp, _ = _issue_token_pair(db, user, request=request)
    db.commit()
    return token_resp


@router.post(
    "/refresh",
    response_model=TokenResponse,
    dependencies=[Depends(enforce_auth_rate_limit("refresh"))],
)
def refresh_tokens(payload: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    try:
        decoded = decode_token(payload.refresh_token, expected_type="refresh")
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )

    token_hash = hash_token(payload.refresh_token)
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    if stored is None or stored.jti != decoded.get("jti"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token not recognized.",
        )

    now = utcnow()
    if stored.revoked:
        # Refresh token reuse detected -> revoke entire family
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == stored.family_id, RefreshToken.revoked.is_(False))
            .values(revoked=True, revoked_at=now)
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked.",
        )

    exp = stored.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp <= now:
        stored.revoked = True
        stored.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired.",
        )

    # Atomic conditional revocation prevents concurrent double-rotation races on PostgreSQL
    revoke_result = db.execute(
        update(RefreshToken)
        .where(RefreshToken.id == stored.id, RefreshToken.revoked.is_(False))
        .values(revoked=True, revoked_at=now)
    )
    if revoke_result.rowcount != 1:
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == stored.family_id, RefreshToken.revoked.is_(False))
            .values(revoked=True, revoked_at=now)
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked.",
        )

    user = db.get(User, stored.user_id)
    if user is None or not user.is_active or user.is_deleted:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or deleted.",
        )

    token_resp, new_jti = _issue_token_pair(db, user, request=request, family_id=stored.family_id)
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.id == stored.id)
        .values(replaced_by_jti=new_jti)
    )
    db.commit()
    return token_resp


@router.post("/logout", response_model=StatusResponse)
def logout(
    payload: LogoutRequest | None = None,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    now = utcnow()
    if payload and payload.refresh_token:
        token_hash = hash_token(payload.refresh_token)
        stored = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
        if stored and not stored.revoked:
            stored.revoked = True
            stored.revoked_at = now
    elif current_user is not None:
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == current_user.id, RefreshToken.revoked.is_(False))
            .values(revoked=True, revoked_at=now)
        )
    db.commit()
    return StatusResponse(status="logged_out")


@router.delete("/account", response_model=StatusResponse)
def delete_account(
    payload: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Google Play compliant account deletion & PII anonymization flow.

    Anonymizes personal identifiers, disables authentication, and revokes all
    active refresh tokens while preserving immutable ledger/order records for
    accounting and audit integrity.
    """
    if payload.password is not None and not verify_password(
        payload.password, current_user.password_hash
    ):
        raise bad_request("Current password confirmation failed.")

    now = utcnow()
    anon_email = f"deleted+{current_user.id}@deleted.invalid"
    current_user.email = anon_email
    current_user.full_name = "Deleted User"
    current_user.phone = None
    current_user.password_hash = hash_password(secrets.token_urlsafe(32))
    current_user.is_active = False
    current_user.is_deleted = True
    current_user.deleted_at = now
    current_user.is_moderator = False
    current_user.is_admin = False

    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == current_user.id, RefreshToken.revoked.is_(False))
        .values(revoked=True, revoked_at=now)
    )
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="user.account_deleted",
        entity_type="user",
        entity_id=current_user.id,
        summary="Account deleted and PII anonymized by user request.",
    )
    db.commit()
    return StatusResponse(status="deleted", anonymized_user_id=current_user.id)


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    dependencies=[Depends(enforce_auth_rate_limit("forgot_password"))],
)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Initiate password reset via local dev adapter (no real SMTP configured).

    In development/test, returns `dev_token` so local UI and E2E tests can
    complete the reset flow without fabricating email delivery. In staging or
    production, never returns tokens or enumerates email existence.
    """
    settings = get_settings()
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    dev_token: str | None = None
    adapter_used = "smtp" if settings.smtp_configured else "local_dev_no_smtp"
    msg_text = (
        "If an active account matches that email, a reset link/token has been issued."
    )

    if user is not None and user.is_active and not user.is_deleted:
        raw_token = secrets.token_urlsafe(32)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=utcnow() + timedelta(minutes=30),
            )
        )
        record_audit(
            db,
            actor_user_id=user.id,
            action="auth.password_reset_requested",
            entity_type="user",
            entity_id=user.id,
            summary=f"Issued password reset token via {adapter_used} adapter.",
        )
        db.commit()

        email_result = send_email(
            to_email=user.email,
            subject="Farmer-to-World password reset token",
            body_text=(
                "A password reset was requested for your Farmer-to-World account.\n\n"
                f"Reset token (valid 30 minutes):\n{raw_token}\n\n"
                "If you did not request this, you can safely ignore this email."
            ),
        )
        adapter_used = email_result.adapter
        if not email_result.sent and email_result.adapter == "local_dev_no_smtp" and settings.APP_ENV in ("development", "test"):
            dev_token = raw_token
            msg_text = (
                "If an active account matches that email, a reset token has been generated. "
                "No SMTP server is configured in this environment."
            )
        elif email_result.sent:
            msg_text = "If an active account matches that email, a reset email has been sent via SMTP."

    return ForgotPasswordResponse(
        status="accepted",
        adapter=adapter_used,
        message=msg_text,
        dev_token=dev_token,
    )


@router.post(
    "/reset",
    response_model=StatusResponse,
    dependencies=[Depends(enforce_auth_rate_limit("reset_password"))],
)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    now = utcnow()
    token_hash = hash_token(payload.token)
    stored = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    )
    if stored is None or stored.used_at is not None:
        raise bad_request("Invalid or already-used password reset token.")

    exp = stored.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp <= now:
        raise bad_request("Password reset token has expired.")

    # Atomic single-use guard
    marked = db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.id == stored.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    if marked.rowcount != 1:
        db.rollback()
        raise bad_request("Password reset token has already been used.")

    user = db.get(User, stored.user_id)
    if user is None or user.is_deleted or not user.is_active:
        db.rollback()
        raise bad_request("Target account is inactive or deleted.")

    user.password_hash = hash_password(payload.new_password)
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked.is_(False))
        .values(revoked=True, revoked_at=now)
    )
    record_audit(
        db,
        actor_user_id=user.id,
        action="auth.password_reset_completed",
        entity_type="user",
        entity_id=user.id,
        summary="Password reset completed and active refresh tokens revoked.",
    )
    db.commit()
    return StatusResponse(status="password_reset")


@router.post(
    "/verify-email",
    response_model=VerifyEmailResponse,
    dependencies=[Depends(enforce_auth_rate_limit("verify_email"))],
)
def verify_email(
    payload: VerifyEmailRequest | None = None,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Dual-mode email verification with SMTP or local_dev_no_smtp adapter."""
    settings = get_settings()
    now = utcnow()

    if payload and payload.token:
        token_hash = hash_token(payload.token)
        stored = db.scalar(
            select(EmailVerificationToken).where(
                EmailVerificationToken.token_hash == token_hash
            )
        )
        if stored is None or stored.used_at is not None:
            raise bad_request("Invalid or already-used verification token.")
        exp = stored.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp <= now:
            raise bad_request("Verification token has expired.")

        marked = db.execute(
            update(EmailVerificationToken)
            .where(
                EmailVerificationToken.id == stored.id,
                EmailVerificationToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
        if marked.rowcount != 1:
            db.rollback()
            raise bad_request("Verification token has already been used.")

        user = db.get(User, stored.user_id)
        if user is None or user.is_deleted:
            db.rollback()
            raise bad_request("Account not found.")
        user.email_verified = True
        user.email_verified_at = now
        db.commit()
        return VerifyEmailResponse(
            status="verified",
            adapter="smtp" if settings.smtp_configured else "local_dev_no_smtp",
            verified=True,
            message="Email address verified.",
        )

    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Provide a verification token or sign in to request one.",
        )

    if current_user.email_verified:
        return VerifyEmailResponse(
            status="already_verified",
            adapter="smtp" if settings.smtp_configured else "local_dev_no_smtp",
            verified=True,
            message="Email address is already verified.",
        )

    raw_token = secrets.token_urlsafe(32)
    db.add(
        EmailVerificationToken(
            user_id=current_user.id,
            token_hash=hash_token(raw_token),
            expires_at=now + timedelta(hours=24),
        )
    )
    db.commit()

    email_result = send_email(
        to_email=current_user.email,
        subject="Verify your Farmer-to-World email address",
        body_text=(
            "Welcome to Farmer-to-World.\n\n"
            f"Verification token (valid 24 hours):\n{raw_token}\n"
        ),
    )
    expose_dev = not email_result.sent and email_result.adapter == "local_dev_no_smtp" and settings.APP_ENV in ("development", "test")
    return VerifyEmailResponse(
        status="verification_token_issued",
        adapter=email_result.adapter,
        verified=False,
        message=(
            "Verification email sent via SMTP."
            if email_result.sent
            else "Verification token issued via local_dev_no_smtp adapter. No SMTP email was sent."
        ),
        dev_token=raw_token if expose_dev else None,
    )


@router.post("/mfa/setup", response_model=MfaSetupResponse)
def mfa_setup(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate and store an encrypted TOTP secret for the signed-in user.

    The plaintext secret is returned ONCE during setup so the user can enroll
    an authenticator app; it is never returned by any subsequent endpoint.
    """
    if current_user.mfa_enabled:
        raise conflict("MFA is already enabled. Disable it first to re-enroll.")
    secret = generate_totp_secret()
    current_user.mfa_secret_encrypted = encrypt_secret(secret)
    current_user.mfa_enabled = False
    current_user.mfa_verified_at = None
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="auth.mfa_setup_started",
        entity_type="user",
        entity_id=current_user.id,
        summary="Generated pending TOTP MFA secret.",
    )
    db.commit()
    return MfaSetupResponse(
        secret=secret,
        otpauth_uri=build_otpauth_uri(secret, current_user.email),
        issuer="Farmer-to-World",
        mfa_enabled=False,
    )


@router.post("/mfa/verify", response_model=MfaStatusResponse)
def mfa_verify(
    payload: MfaCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.mfa_secret_encrypted:
        raise bad_request("MFA setup has not been initiated for this account.")
    secret = decrypt_secret(current_user.mfa_secret_encrypted)
    if not verify_totp(secret, payload.code):
        raise bad_request("Invalid 6-digit authenticator code.")
    current_user.mfa_enabled = True
    current_user.mfa_verified_at = utcnow()
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="auth.mfa_enabled",
        entity_type="user",
        entity_id=current_user.id,
        summary="TOTP MFA verified and enabled.",
    )
    db.commit()
    return MfaStatusResponse(status="mfa_enabled", mfa_enabled=True)


@router.post("/mfa/disable", response_model=MfaStatusResponse)
def mfa_disable(
    payload: MfaCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.mfa_enabled or not current_user.mfa_secret_encrypted:
        raise bad_request("MFA is not currently enabled.")
    secret = decrypt_secret(current_user.mfa_secret_encrypted)
    if not verify_totp(secret, payload.code):
        raise bad_request("Invalid 6-digit authenticator code.")
    current_user.mfa_enabled = False
    current_user.mfa_secret_encrypted = None
    current_user.mfa_verified_at = None
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="auth.mfa_disabled",
        entity_type="user",
        entity_id=current_user.id,
        summary="TOTP MFA disabled after code verification.",
    )
    db.commit()
    return MfaStatusResponse(status="mfa_disabled", mfa_enabled=False)
