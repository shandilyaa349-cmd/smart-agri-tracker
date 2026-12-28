from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.accounts.models import OrganizationMembership
from app.auth.models import User
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.errors import bad_request, forbidden, not_found
from app.core.types import utcnow
from app.messages.models import Conversation, ConversationParticipant, Message
from app.messages.schemas import ConversationCreate, ConversationOut, MessageCreate, MessageOut
from app.moderation.models import UserBlock

router = APIRouter(prefix="/api/v1/conversations", tags=["messages"])


def _is_blocked_between(db: Session, user_a: str, user_b: str) -> bool:
    row = db.scalar(
        select(UserBlock).where(
            or_(
                and_(
                    UserBlock.blocker_user_id == user_a,
                    UserBlock.blocked_user_id == user_b,
                ),
                and_(
                    UserBlock.blocker_user_id == user_b,
                    UserBlock.blocked_user_id == user_a,
                ),
            )
        )
    )
    return row is not None


def _assert_participant(db: Session, conversation_id: str, user_id: str) -> None:
    part = db.scalar(
        select(ConversationParticipant).where(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id == user_id,
        )
    )
    if part is None:
        raise forbidden("You are not a participant in this conversation.")


def _to_conv_out(db: Session, conv: Conversation) -> ConversationOut:
    part_ids = list(
        db.scalars(
            select(ConversationParticipant.user_id).where(
                ConversationParticipant.conversation_id == conv.id
            )
        ).all()
    )
    last_msg = db.scalar(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .limit(1)
    )
    return ConversationOut(
        id=conv.id,
        subject=conv.subject,
        listing_id=conv.listing_id,
        rfq_id=conv.rfq_id,
        participant_user_ids=part_ids,
        last_message_preview=last_msg.body[:120] if last_msg else None,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.get("", response_model=list[ConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv_ids = list(
        db.scalars(
            select(ConversationParticipant.conversation_id).where(
                ConversationParticipant.user_id == current_user.id
            )
        ).all()
    )
    if not conv_ids:
        return []
    convs = db.scalars(
        select(Conversation)
        .where(Conversation.id.in_(conv_ids))
        .order_by(Conversation.updated_at.desc())
    ).all()
    return [_to_conv_out(db, c) for c in convs]


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_user_id = payload.participant_user_id
    if not target_user_id and payload.participant_org_id:
        member = db.scalar(
            select(OrganizationMembership)
            .where(OrganizationMembership.organization_id == payload.participant_org_id)
            .order_by(OrganizationMembership.created_at.asc())
            .limit(1)
        )
        if member is None:
            raise not_found("No active member found in target organization.")
        target_user_id = member.user_id

    if not target_user_id:
        raise bad_request("Provide participant_user_id or participant_org_id.")
    if target_user_id == current_user.id:
        raise bad_request("Cannot start a conversation with yourself.")

    target_user = db.get(User, target_user_id)
    if target_user is None or target_user.is_deleted or not target_user.is_active:
        raise not_found("Recipient user not found.")

    if _is_blocked_between(db, current_user.id, target_user_id):
        raise forbidden("Messaging is unavailable because one user has blocked the other.")

    conv = Conversation(
        subject=payload.subject.strip() if payload.subject else None,
        listing_id=payload.listing_id,
        rfq_id=payload.rfq_id,
        created_by_user_id=current_user.id,
    )
    db.add(conv)
    db.flush()

    db.add_all(
        [
            ConversationParticipant(conversation_id=conv.id, user_id=current_user.id),
            ConversationParticipant(
                conversation_id=conv.id,
                user_id=target_user_id,
                organization_id=payload.participant_org_id,
            ),
        ]
    )
    if payload.initial_message:
        db.add(
            Message(
                conversation_id=conv.id,
                sender_user_id=current_user.id,
                body=payload.initial_message.strip(),
            )
        )
    db.commit()
    db.refresh(conv)
    return _to_conv_out(db, conv)


@router.get("/{conversation_id}/messages", response_model=list[MessageOut])
def list_messages(
    conversation_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.get(Conversation, conversation_id)
    if conv is None:
        raise not_found("Conversation not found.")
    _assert_participant(db, conversation_id, current_user.id)

    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [
        MessageOut(
            id=m.id,
            conversation_id=m.conversation_id,
            sender_user_id=m.sender_user_id,
            body=m.body,
            created_at=m.created_at,
        )
        for m in rows
    ]


@router.post(
    "/{conversation_id}/messages",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
)
def send_message(
    conversation_id: str,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.get(Conversation, conversation_id)
    if conv is None:
        raise not_found("Conversation not found.")
    _assert_participant(db, conversation_id, current_user.id)

    other_ids = list(
        db.scalars(
            select(ConversationParticipant.user_id).where(
                ConversationParticipant.conversation_id == conversation_id,
                ConversationParticipant.user_id != current_user.id,
            )
        ).all()
    )
    for other_id in other_ids:
        if _is_blocked_between(db, current_user.id, other_id):
            raise forbidden("Cannot send message because one user has blocked the other.")

    msg = Message(
        conversation_id=conversation_id,
        sender_user_id=current_user.id,
        body=payload.body.strip(),
    )
    conv.updated_at = utcnow()
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return MessageOut(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        body=msg.body,
        created_at=msg.created_at,
    )
