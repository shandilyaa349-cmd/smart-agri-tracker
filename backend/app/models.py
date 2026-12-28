"""Central model registry so SQLAlchemy metadata and Alembic discover all tables."""

from app.core.database import Base
from app.auth.models import (
    EmailVerificationToken,
    PasswordResetToken,
    RefreshToken,
    User,
)
from app.accounts.models import OrgInvite, Organization, OrganizationMembership
from app.catalog.models import CropCategory, CropVariety, ProductListing
from app.farms.models import CropLot, Farm, InventoryLedgerEntry
from app.fpo.models import LotContribution, PooledLot
from app.rfq.models import BuyerRFQ
from app.quotes.models import Quote, QuoteVersion
from app.orders.models import Order, OrderStatusEvent
from app.messages.models import Conversation, ConversationParticipant, Message
from app.moderation.models import ContentReport, UserBlock
from app.documents.models import DocumentRecord
from app.admin.models import AuditLog
from app.trade.models import (
    CollectionEvent,
    Dispute,
    Notification,
    OfficialSource,
    PartnerJob,
    QualityInspection,
    SampleRequest,
    SavedSearch,
    SavedSupplier,
    SettlementRecord,
    ShipmentMilestone,
    VerificationCheck,
)

__all__ = [
    "Base",
    "User",
    "RefreshToken",
    "PasswordResetToken",
    "EmailVerificationToken",
    "Organization",
    "OrganizationMembership",
    "OrgInvite",
    "CropCategory",
    "CropVariety",
    "ProductListing",
    "Farm",
    "CropLot",
    "InventoryLedgerEntry",
    "PooledLot",
    "LotContribution",
    "BuyerRFQ",
    "Quote",
    "QuoteVersion",
    "Order",
    "OrderStatusEvent",
    "Conversation",
    "ConversationParticipant",
    "Message",
    "ContentReport",
    "UserBlock",
    "DocumentRecord",
    "AuditLog",
    "SampleRequest",
    "VerificationCheck",
    "ShipmentMilestone",
    "Dispute",
    "Notification",
    "OfficialSource",
    "CollectionEvent",
    "QualityInspection",
    "PartnerJob",
    "SettlementRecord",
    "SavedSupplier",
    "SavedSearch",
]
