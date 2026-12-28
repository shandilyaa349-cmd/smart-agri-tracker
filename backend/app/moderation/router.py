from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user, record_audit
from app.core.errors import bad_request, not_found
from app.moderation.models import ContentReport, UserBlock
from app.moderation.schemas import BlockCreate, BlockOut, ReportCreate, ReportOut

router = APIRouter(prefix="/api/v1", tags=["moderation"])


def _to_report_out(r: ContentReport) -> ReportOut:
    return ReportOut(
        id=r.id,
        reporter_user_id=r.reporter_user_id,
        target_type=r.target_type,
        target_id=r.target_id,
        reason=r.reason,
        details=r.details,
        status=r.status,
        resolution_notes=r.resolution_notes,
        resolved_at=r.resolved_at,
        created_at=r.created_at,
    )


@router.post("/reports", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = ContentReport(
        reporter_user_id=current_user.id,
        target_type=payload.target_type,
        target_id=payload.target_id.strip(),
        reason=payload.reason,
        details=payload.details.strip() if payload.details else None,
        status="open",
    )
    db.add(report)
    db.flush()
    record_audit(
        db,
        actor_user_id=current_user.id,
        action="report.created",
        entity_type=payload.target_type,
        entity_id=payload.target_id,
        summary=f"Content reported for '{payload.reason}'.",
    )
    db.commit()
    db.refresh(report)
    return _to_report_out(report)


@router.get("/reports/mine", response_model=list[ReportOut])
def list_my_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(ContentReport)
        .where(ContentReport.reporter_user_id == current_user.id)
        .order_by(ContentReport.created_at.desc())
    ).all()
    return [_to_report_out(r) for r in rows]


@router.get("/blocks", response_model=list[BlockOut])
def list_blocks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(UserBlock)
        .where(UserBlock.blocker_user_id == current_user.id)
        .order_by(UserBlock.created_at.desc())
    ).all()
    return [
        BlockOut(
            id=b.id,
            blocker_user_id=b.blocker_user_id,
            blocked_user_id=b.blocked_user_id,
            reason=b.reason,
            created_at=b.created_at,
        )
        for b in rows
    ]


@router.post("/blocks", response_model=BlockOut, status_code=status.HTTP_201_CREATED)
def block_user(
    payload: BlockCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.blocked_user_id == current_user.id:
        raise bad_request("You cannot block yourself.")
    target = db.get(User, payload.blocked_user_id)
    if target is None:
        raise not_found("User not found.")

    existing = db.scalar(
        select(UserBlock).where(
            UserBlock.blocker_user_id == current_user.id,
            UserBlock.blocked_user_id == payload.blocked_user_id,
        )
    )
    if existing is not None:
        return BlockOut(
            id=existing.id,
            blocker_user_id=existing.blocker_user_id,
            blocked_user_id=existing.blocked_user_id,
            reason=existing.reason,
            created_at=existing.created_at,
        )

    block = UserBlock(
        blocker_user_id=current_user.id,
        blocked_user_id=payload.blocked_user_id,
        reason=payload.reason.strip() if payload.reason else None,
    )
    db.add(block)
    db.commit()
    db.refresh(block)
    return BlockOut(
        id=block.id,
        blocker_user_id=block.blocker_user_id,
        blocked_user_id=block.blocked_user_id,
        reason=block.reason,
        created_at=block.created_at,
    )


@router.delete("/blocks/{blocked_user_id}", status_code=status.HTTP_200_OK)
def unblock_user(
    blocked_user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(UserBlock).where(
            UserBlock.blocker_user_id == current_user.id,
            UserBlock.blocked_user_id == blocked_user_id,
        )
    )
    if existing is None:
        raise not_found("Block record not found.")
    db.delete(existing)
    db.commit()
    return {"status": "unblocked", "blocked_user_id": blocked_user_id}
