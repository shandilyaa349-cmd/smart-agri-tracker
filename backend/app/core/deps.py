from __future__ import annotations

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.accounts.models import OrganizationMembership
from app.admin.models import AuditLog
from app.auth.models import User
from app.core.database import get_db
from app.core.errors import forbidden
from app.core.security import decode_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = decode_token(credentials.credentials, expected_type="access")
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    user = db.get(User, user_id)
    if user is None or not user.is_active or user.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or deleted.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None or not credentials.credentials:
        return None
    try:
        payload = decode_token(credentials.credentials, expected_type="access")
        user = db.get(User, payload.get("sub"))
        if user and user.is_active and not user.is_deleted:
            return user
    except jwt.InvalidTokenError:
        return None
    return None


def get_user_org_ids(db: Session, user_id: str) -> list[str]:
    rows = db.scalars(
        select(OrganizationMembership.organization_id).where(
            OrganizationMembership.user_id == user_id
        )
    ).all()
    return list(rows)


def get_user_roles(db: Session, user: User) -> list[str]:
    org_roles = set(
        db.scalars(
            select(OrganizationMembership.role).where(
                OrganizationMembership.user_id == user.id
            )
        ).all()
    )
    if user.is_moderator:
        org_roles.add("moderator")
    if user.is_admin:
        org_roles.add("admin")
    return sorted(org_roles)


def require_org_membership(
    db: Session,
    user: User,
    org_id: str,
    allowed_roles: set[str] | None = None,
    allow_moderator: bool = False,
) -> OrganizationMembership | None:
    membership = db.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.organization_id == org_id,
        )
    )
    if membership is not None:
        if allowed_roles is None or membership.role in allowed_roles:
            return membership
        if allow_moderator and (user.is_moderator or user.is_admin):
            return membership
        raise forbidden("Insufficient role within organization.")
    if allow_moderator and (user.is_moderator or user.is_admin):
        return None
    raise forbidden("You do not belong to this organization.")


def require_moderator(user: User = Depends(get_current_user)) -> User:
    if not (user.is_moderator or user.is_admin):
        raise forbidden("Moderator or administrator role required.")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise forbidden("Administrator role required.")
    return user


def record_audit(
    db: Session,
    actor_user_id: str | None,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    summary: str | None = None,
    details: dict | None = None,
) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            summary=summary,
            details=details,
        )
    )
