from __future__ import annotations

import secrets
from datetime import timedelta, timezone
from fastapi import APIRouter, Depends, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.accounts.models import OrgInvite, Organization, OrganizationMembership
from app.accounts.schemas import (
    AddMemberRequest,
    OrgInviteAcceptRequest,
    OrgInviteCreate,
    OrgInviteOut,
    OrgInviteResponse,
    OrganizationCreate,
    OrganizationMemberOut,
    OrganizationOut,
    UpdateMeRequest,
)
from app.auth.models import User
from app.auth.router import build_user_profile
from app.auth.schemas import UserProfile
from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, get_user_org_ids, record_audit, require_org_membership
from app.core.email import send_email
from app.core.errors import bad_request, conflict, forbidden, not_found
from app.core.security import hash_token
from app.core.types import utcnow

router = APIRouter(prefix="/api/v1", tags=["accounts"])

_ORG_TYPE_DEFAULT_ROLE = {
    "farm": "farmer",
    "fpo": "fpo_manager",
    "buyer": "buyer",
    "exporter": "exporter",
}


def _to_org_out(org: Organization) -> OrganizationOut:
    return OrganizationOut(
        id=org.id,
        name=org.name,
        org_type=org.org_type,
        country_code=org.country_code,
        state_region=org.state_region,
        district=org.district,
        description=org.description,
        verification_status=org.verification_status,
        is_synthetic=org.is_synthetic,
        created_at=org.created_at,
    )


@router.get("/me", response_model=UserProfile)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_user_profile(db, current_user)


@router.patch("/me", response_model=UserProfile)
def update_me(
    payload: UpdateMeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip() or None
    if payload.country_code is not None:
        current_user.country_code = payload.country_code.upper()
    db.commit()
    db.refresh(current_user)
    return build_user_profile(db, current_user)


@router.get("/organizations", response_model=list[OrganizationOut])
def list_organizations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_admin or current_user.is_moderator:
        orgs = db.scalars(select(Organization).order_by(Organization.name.asc())).all()
    else:
        org_ids = get_user_org_ids(db, current_user.id)
        if not org_ids:
            return []
        orgs = db.scalars(
            select(Organization)
            .where(Organization.id.in_(org_ids))
            .order_by(Organization.name.asc())
        ).all()
    return [_to_org_out(o) for o in orgs]


@router.post("/organizations", response_model=OrganizationOut, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = Organization(
        name=payload.name.strip(),
        org_type=payload.org_type,
        country_code=payload.country_code.upper(),
        state_region=payload.state_region.strip() if payload.state_region else None,
        district=payload.district.strip() if payload.district else None,
        description=payload.description.strip() if payload.description else None,
        verification_status="unverified",
    )
    db.add(org)
    db.flush()

    role = payload.member_role or _ORG_TYPE_DEFAULT_ROLE[payload.org_type]
    db.add(
        OrganizationMembership(
            user_id=current_user.id,
            organization_id=org.id,
            role=role,
            is_primary=False,
        )
    )
    db.commit()
    db.refresh(org)
    return _to_org_out(org)


@router.get("/organizations/invites/mine", response_model=list[OrgInviteOut])
def list_my_org_invites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(OrgInvite, Organization.name)
        .join(Organization, Organization.id == OrgInvite.organization_id)
        .where(OrgInvite.email == current_user.email.lower().strip())
        .order_by(OrgInvite.created_at.desc())
    ).all()
    return [
        OrgInviteOut(
            id=inv.id,
            organization_id=inv.organization_id,
            organization_name=org_name,
            email=inv.email,
            role=inv.role,
            expires_at=inv.expires_at,
            accepted_at=inv.accepted_at,
            created_at=inv.created_at,
        )
        for inv, org_name in rows
    ]


@router.post("/organizations/invites/accept", response_model=OrganizationMemberOut)
def accept_org_invite(
    payload: OrgInviteAcceptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = utcnow()
    token_hash = hash_token(payload.token)
    invite = db.scalar(select(OrgInvite).where(OrgInvite.token_hash == token_hash))
    if invite is None or invite.accepted_at is not None:
        raise bad_request("Invalid or already-accepted invitation token.")
    if invite.email.lower() != current_user.email.lower():
        raise forbidden("This invitation was issued for a different email address.")

    exp = invite.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp <= now:
        raise bad_request("Invitation token has expired.")

    marked = db.execute(
        update(OrgInvite)
        .where(OrgInvite.id == invite.id, OrgInvite.accepted_at.is_(None))
        .values(accepted_at=now, accepted_by_user_id=current_user.id)
    )
    if marked.rowcount != 1:
        db.rollback()
        raise bad_request("Invitation has already been accepted.")

    membership = db.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.user_id == current_user.id,
            OrganizationMembership.organization_id == invite.organization_id,
        )
    )
    if membership is None:
        membership = OrganizationMembership(
            user_id=current_user.id,
            organization_id=invite.organization_id,
            role=invite.role,
            is_primary=False,
        )
        db.add(membership)
        db.flush()

    record_audit(
        db,
        actor_user_id=current_user.id,
        action="org.invite_accepted",
        entity_type="organization",
        entity_id=invite.organization_id,
        summary=f"Accepted invite with role '{invite.role}'.",
    )
    db.commit()
    db.refresh(membership)
    return OrganizationMemberOut(
        id=membership.id,
        user_id=current_user.id,
        organization_id=membership.organization_id,
        full_name=current_user.full_name,
        email=current_user.email,
        role=membership.role,
        created_at=membership.created_at,
    )


@router.get("/organizations/{org_id}", response_model=OrganizationOut)
def get_organization(
    org_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.get(Organization, org_id)
    if org is None:
        raise not_found("Organization not found.")
    require_org_membership(db, current_user, org_id, allow_moderator=True)
    return _to_org_out(org)


@router.post("/organizations/{org_id}/invites", response_model=OrgInviteResponse, status_code=status.HTTP_201_CREATED)
def create_org_invite(
    org_id: str,
    payload: OrgInviteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Double-opt-in organization invitation (returns neutral response, no email enumeration)."""
    org = db.get(Organization, org_id)
    if org is None:
        raise not_found("Organization not found.")
    require_org_membership(
        db,
        current_user,
        org_id,
        allowed_roles={"fpo_manager", "exporter", "buyer", "farmer"},
        allow_moderator=True,
    )
    settings = get_settings()
    target_email = payload.email.lower().strip()
    raw_token = secrets.token_urlsafe(32)
    db.add(
        OrgInvite(
            organization_id=org_id,
            invited_by_user_id=current_user.id,
            email=target_email,
            role=payload.role,
            token_hash=hash_token(raw_token),
            expires_at=utcnow() + timedelta(days=7),
        )
    )
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="org.invite_created",
        entity_type="organization",
        entity_id=org_id,
        summary=f"Issued double-opt-in invite for role '{payload.role}'.",
    )
    db.commit()

    email_result = send_email(
        to_email=target_email,
        subject=f"Invitation to join {org.name} on Farmer-to-World",
        body_text=(
            f"You have been invited to join '{org.name}' as '{payload.role}'.\n"
            f"To accept, sign in with {target_email} and submit this token:\n\n{raw_token}\n\n"
            "This invitation expires in 7 days. Ignore if unexpected."
        ),
    )
    expose_dev = not email_result.sent and email_result.adapter == "local_dev_no_smtp" and settings.APP_ENV in ("development", "test")
    return OrgInviteResponse(
        status="invite_processed",
        adapter=email_result.adapter,
        message=(
            "Invitation email sent via SMTP."
            if email_result.sent
            else "Invitation created via local_dev_no_smtp adapter (no SMTP email sent)."
        ),
        dev_token=raw_token if expose_dev else None,
    )


@router.get("/organizations/{org_id}/members", response_model=list[OrganizationMemberOut])
def list_org_members(
    org_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.get(Organization, org_id)
    if org is None:
        raise not_found("Organization not found.")
    require_org_membership(db, current_user, org_id, allow_moderator=True)
    rows = db.execute(
        select(OrganizationMembership, User)
        .join(User, User.id == OrganizationMembership.user_id)
        .where(OrganizationMembership.organization_id == org_id)
        .order_by(OrganizationMembership.created_at.asc())
    ).all()
    return [
        OrganizationMemberOut(
            id=m.id,
            user_id=u.id,
            organization_id=m.organization_id,
            full_name=u.full_name,
            email=u.email,
            role=m.role,
            created_at=m.created_at,
        )
        for m, u in rows
    ]


@router.post(
    "/organizations/{org_id}/members",
    response_model=OrganizationMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def add_org_member(
    org_id: str,
    payload: AddMemberRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a member to an organization by email.

    Pre-launch convenience endpoint preserved for backward compatibility and tests.
    Prefer double-opt-in `POST /api/v1/organizations/{org_id}/invites` for production.
    """
    org = db.get(Organization, org_id)
    if org is None:
        raise not_found("Organization not found.")
    require_org_membership(
        db,
        current_user,
        org_id,
        allowed_roles={"fpo_manager", "exporter", "buyer", "farmer"},
        allow_moderator=True,
    )
    user = db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if user is None or user.is_deleted:
        raise not_found("Unable to add member with the provided email.")
    existing = db.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.organization_id == org_id,
        )
    )
    if existing is not None:
        raise conflict("User is already a member of this organization.")
    membership = OrganizationMembership(
        user_id=user.id,
        organization_id=org_id,
        role=payload.role,
        is_primary=False,
    )
    db.add(membership)
    db.commit()
    db.refresh(membership)
    return OrganizationMemberOut(
        id=membership.id,
        user_id=user.id,
        organization_id=org_id,
        full_name=user.full_name,
        email=user.email,
        role=membership.role,
        created_at=membership.created_at,
    )
