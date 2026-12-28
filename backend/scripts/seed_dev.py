"""Development/staging seed script with clearly labeled SYNTHETIC fixture data.

Populates the illustrative Maharashtra -> UAE G9 Cavendish banana pilot scenario:
- 4 consenting farmers x 5 MT = 20 MT pooled lot (zero double-counting)
- Buyer 20 MT RFQ, sample request, versioned quote, manual order (is_escrow=False)
- Collection event, quality inspection, independent verification records
- Manual shipment milestone, 4 farmer reconciliation settlements (is_escrow=False)
- Official source registry (APEDA, SFAC, DGFT, NDDB, UN Comtrade, FAOSTAT)
- Trade notifications & restricted Play reviewer accounts

Safety guard: refuses to run when APP_ENV=production unless
ALLOW_PRODUCTION_SEED=I_UNDERSTAND_SYNTHETIC_DATA is explicitly set.
"""
from __future__ import annotations

import os
import sys
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select  # noqa: E402

import app.models  # noqa: F401, E402
from app.accounts.models import Organization, OrganizationMembership  # noqa: E402
from app.auth.models import User  # noqa: E402
from app.catalog.models import CropCategory, CropVariety, ProductListing  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.database import get_session_factory  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.core.types import utcnow  # noqa: E402
from app.farms.models import CropLot, Farm, InventoryLedgerEntry  # noqa: E402
from app.fpo.models import LotContribution, PooledLot  # noqa: E402
from app.orders.models import Order, OrderStatusEvent  # noqa: E402
from app.quotes.models import Quote, QuoteVersion  # noqa: E402
from app.rfq.models import BuyerRFQ  # noqa: E402
from app.trade.models import (  # noqa: E402
    CollectionEvent,
    Notification,
    OfficialSource,
    PartnerJob,
    QualityInspection,
    SampleRequest,
    SettlementRecord,
    ShipmentMilestone,
    VerificationCheck,
)


def _get_or_create_user(db, email: str, full_name: str, password: str, country: str, *, is_mod: bool = False, is_admin: bool = False) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            country_code=country,
            is_active=True,
            is_deleted=False,
            is_synthetic=True,
            email_verified=True,
            email_verified_at=utcnow(),
            is_moderator=is_mod,
            is_admin=is_admin,
        )
        db.add(user)
        db.flush()
    return user


def _get_or_create_org(db, name: str, org_type: str, country: str, state: str | None = None, district: str | None = None) -> Organization:
    org = db.scalar(select(Organization).where(Organization.name == name))
    if org is None:
        org = Organization(
            name=name,
            org_type=org_type,
            country_code=country,
            state_region=state,
            district=district,
            description="SYNTHETIC FIXTURE DATA — Illustrative pilot lane record, not a real business or offer.",
            verification_status="unverified",
            is_synthetic=True,
        )
        db.add(org)
        db.flush()
    return org


def _ensure_membership(db, user: User, org: Organization, role: str, is_primary: bool = True) -> None:
    existing = db.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.organization_id == org.id,
        )
    )
    if existing is None:
        db.add(
            OrganizationMembership(
                user_id=user.id,
                organization_id=org.id,
                role=role,
                is_primary=is_primary,
            )
        )
        db.flush()


OFFICIAL_SOURCES = [
    ("apeda-farmer-connect", "APEDA Farmer Connect", "https://farmerconnect.apeda.gov.in/login/EXPIndex", "marketplace_benchmark", "IN", "Official Indian government portal connecting FPOs/FPCs and exporters. Benchmark reference only; no automated integration or endorsement."),
    ("apeda-hortinet", "APEDA HortiNet", "https://apeda.gov.in/hortinet-static", "traceability", "IN", "Horticultural traceability, inspection, packing, and certification reference for supported export crops."),
    ("apeda-rcmc", "APEDA RCMC", "https://apeda.gov.in/RCMC", "compliance", "IN", "Registration-Cum-Membership Certificate guidance for scheduled agricultural exports from India."),
    ("dgft-iec", "DGFT IEC Manual", "https://content.dgft.gov.in/Website/IEC_Manual_V4.0.pdf", "compliance", "IN", "Directorate General of Foreign Trade Importer-Exporter Code reference manual."),
    ("sfac-fpo", "SFAC FPO Directory", "https://sfacindia.com/fpoundercss.aspx", "fpo_directory", "IN", "Small Farmers' Agribusiness Consortium directory and FAQ on Farmer Producer Organizations."),
    ("nddb-anand", "NDDB Anand Pattern", "https://www.nddb.coop/farmer/dairying/movement", "cooperative_model", "IN", "Reference overview of India's three-tier cooperative model."),
    ("un-comtrade", "UN Comtrade", "https://comtradeplus.un.org/", "trade_stats", "GLOBAL", "Aggregate international trade statistics for market research (not individual buyer intent)."),
    ("faostat", "FAOSTAT", "https://www.fao.org/faostat/", "trade_stats", "GLOBAL", "UN FAO global food and agriculture production/trade aggregate statistics."),
]


def seed() -> None:
    settings = get_settings()
    override = os.environ.get("ALLOW_PRODUCTION_SEED", "")
    if settings.APP_ENV == "production" and override != "I_UNDERSTAND_SYNTHETIC_DATA":
        raise SystemExit(
            "REFUSED: seed_dev.py will not run when APP_ENV=production. "
            "Set ALLOW_PRODUCTION_SEED=I_UNDERSTAND_SYNTHETIC_DATA only if intentional."
        )

    dev_password = os.environ.get("SEED_REVIEWER_PASSWORD", "LocalDevOnly!ChangeMe2026")
    SessionLocal = get_session_factory()
    db = SessionLocal()
    try:
        # 1. Crop catalog
        fruits = db.scalar(select(CropCategory).where(CropCategory.slug == "fresh-fruits"))
        if fruits is None:
            fruits = CropCategory(
                slug="fresh-fruits",
                name="Fresh Fruits",
                hs_code="0803",
                description="Fresh horticultural produce including bananas, grapes, and mangoes.",
            )
            db.add(fruits)
            db.flush()

        grains = db.scalar(select(CropCategory).where(CropCategory.slug == "grains-rice"))
        if grains is None:
            grains = CropCategory(
                slug="grains-rice",
                name="Grains & Rice",
                hs_code="1006",
                description="Non-perishable staple grains including basmati and non-basmati rice.",
            )
            db.add(grains)
            db.flush()

        if db.scalar(select(CropVariety).where(CropVariety.slug == "cavendish-g9")) is None:
            db.add(CropVariety(category_id=fruits.id, slug="cavendish-g9", name="Grand Nain (G9) Cavendish", standard_grades="Export Grade A, Export Grade B, Domestic"))
        if db.scalar(select(CropVariety).where(CropVariety.slug == "basmati-1121")) is None:
            db.add(CropVariety(category_id=grains.id, slug="basmati-1121", name="Basmati 1121", standard_grades="Extra Long Steam, Sella Golden"))
        db.flush()

        # 2. Official source registry
        now = utcnow()
        for code, name, url, category, scope, desc in OFFICIAL_SOURCES:
            if db.scalar(select(OfficialSource).where(OfficialSource.code == code)) is None:
                db.add(OfficialSource(code=code, name=name, url=url, category=category, country_scope=scope, description=desc, last_reviewed_at=now))
        db.flush()

        # 3. Synthetic reviewer & role accounts
        farmer = _get_or_create_user(db, "reviewer.farmer@example.com", "Demo Farmer 1 (Synthetic)", dev_password, "IN")
        fpo_mgr = _get_or_create_user(db, "reviewer.fpo@example.com", "Demo FPO Manager (Synthetic)", dev_password, "IN")
        buyer = _get_or_create_user(db, "reviewer.buyer@example.com", "Demo Buyer (Synthetic)", dev_password, "AE")
        moderator = _get_or_create_user(db, "reviewer.moderator@example.com", "Demo Moderator (Synthetic)", dev_password, "IN", is_mod=True)
        admin = _get_or_create_user(db, "reviewer.admin@example.com", "Demo Admin (Synthetic)", dev_password, "IN", is_mod=True, is_admin=True)

        fpo_org = _get_or_create_org(db, "[SYNTHETIC] Khandesh Banana Producer Group", "fpo", "IN", "Maharashtra", "Jalgaon")
        buyer_org = _get_or_create_org(db, "[SYNTHETIC] Gulf Fresh Import Demo", "buyer", "AE", "Dubai")
        _ensure_membership(db, fpo_mgr, fpo_org, "fpo_manager")
        _ensure_membership(db, buyer, buyer_org, "buyer")

        # 4. 4 consenting farmers x 5 MT = 20 MT pooled lot (illustrative Maharashtra -> UAE scenario)
        today = date.today()
        pool = db.scalar(select(PooledLot).where(PooledLot.title == "[SYNTHETIC] Jalgaon G9 Cavendish Pool -> UAE (20 MT)"))
        if pool is None:
            pool = PooledLot(
                organization_id=fpo_org.id,
                created_by_user_id=fpo_mgr.id,
                title="[SYNTHETIC] Jalgaon G9 Cavendish Pool -> UAE (20 MT)",
                crop_name="Banana",
                variety="G9 Cavendish",
                category_slug="fresh-fruits",
                grade="Export Grade A",
                unit="mt",
                target_quantity=Decimal("20.0000"),
                total_quantity=Decimal("20.0000"),
                target_price_per_unit=Decimal("395.0000"),
                currency_code="USD",
                origin_country="IN",
                origin_region="Jalgaon, Maharashtra",
                harvest_window_start=today + timedelta(days=7),
                harvest_window_end=today + timedelta(days=21),
                description="SYNTHETIC FIXTURE — 4 consenting member farmers x 5 MT each = 20 MT pooled lot (illustrative only).",
                status="open",
                moderation_status="approved",
                is_synthetic=True,
            )
            db.add(pool)
            db.flush()

        farmer_orgs: list[Organization] = []
        farmer_lots: list[CropLot] = []
        farmer_specs = [
            (farmer, "[SYNTHETIC] Jalgaon Demo Growers Plot 1", "[SYNTHETIC] Demo Plot 1 (Raver)", "seed-g9-lot-001"),
            (_get_or_create_user(db, "demo.farmer2@example.com", "Demo Farmer 2 (Synthetic)", dev_password, "IN"), "[SYNTHETIC] Jalgaon Demo Growers Plot 2", "[SYNTHETIC] Demo Plot 2 (Yawal)", "seed-g9-lot-002"),
            (_get_or_create_user(db, "demo.farmer3@example.com", "Demo Farmer 3 (Synthetic)", dev_password, "IN"), "[SYNTHETIC] Jalgaon Demo Growers Plot 3", "[SYNTHETIC] Demo Plot 3 (Bhusawal)", "seed-g9-lot-003"),
            (_get_or_create_user(db, "demo.farmer4@example.com", "Demo Farmer 4 (Synthetic)", dev_password, "IN"), "[SYNTHETIC] Jalgaon Demo Growers Plot 4", "[SYNTHETIC] Demo Plot 4 (Muktainagar)", "seed-g9-lot-004"),
        ]

        for f_user, org_name, farm_name, draft_id in farmer_specs:
            f_org = _get_or_create_org(db, org_name, "farm", "IN", "Maharashtra", "Jalgaon")
            _ensure_membership(db, f_user, f_org, "farmer", is_primary=True)
            # Authorize FPO manager on each member farm org for compliant pooling
            _ensure_membership(db, fpo_mgr, f_org, "fpo_manager", is_primary=False)
            farmer_orgs.append(f_org)

            farm = db.scalar(select(Farm).where(Farm.name == farm_name))
            if farm is None:
                farm = Farm(
                    organization_id=f_org.id,
                    name=farm_name,
                    country_code="IN",
                    state_region="Maharashtra",
                    district="Jalgaon",
                    area_hectares=Decimal("3.5"),
                    primary_crops="G9 Cavendish Banana",
                    is_synthetic=True,
                )
                db.add(farm)
                db.flush()

            lot = db.scalar(select(CropLot).where(CropLot.client_draft_id == draft_id))
            if lot is None:
                lot = CropLot(
                    organization_id=f_org.id,
                    farm_id=farm.id,
                    created_by_user_id=f_user.id,
                    crop_name="Banana",
                    variety="G9 Cavendish",
                    category_slug="fresh-fruits",
                    grade="Export Grade A",
                    quantity_total=Decimal("5.0000"),
                    quantity_available=Decimal("0.0000"),
                    quantity_reserved=Decimal("5.0000"),
                    unit="mt",
                    price_per_unit=Decimal("28000.0000"),
                    currency_code="INR",
                    harvest_date=today + timedelta(days=7),
                    expiry_date=today + timedelta(days=28),
                    origin_country="IN",
                    origin_region="Jalgaon, Maharashtra",
                    packaging="13.5 kg export cartons (illustrative)",
                    min_order_quantity=Decimal("2.0000"),
                    description="SYNTHETIC FIXTURE — 5 MT member lot allocated with explicit consent.",
                    status="allocated",
                    moderation_status="approved",
                    client_draft_id=draft_id,
                    is_synthetic=True,
                )
                db.add(lot)
                db.flush()
                db.add(InventoryLedgerEntry(lot_id=lot.id, actor_user_id=f_user.id, entry_type="initial", quantity_delta=Decimal("5.0000"), balance_after=Decimal("5.0000"), unit="mt", reference_type="lot", reference_id=lot.id, note="SYNTHETIC seed initial stock."))
                db.add(LotContribution(pooled_lot_id=pool.id, lot_id=lot.id, contributor_organization_id=f_org.id, recorded_by_user_id=fpo_mgr.id, quantity=Decimal("5.0000"), unit="mt", consent_given=True, agreed_farmer_rate=Decimal("28000.0000"), currency_code="INR", status="active"))
                db.add(InventoryLedgerEntry(lot_id=lot.id, actor_user_id=fpo_mgr.id, entry_type="pool_allocation", quantity_delta=Decimal("-5.0000"), balance_after=Decimal("0.0000"), unit="mt", reference_type="pooled_lot", reference_id=pool.id, note="SYNTHETIC seed pool allocation (consent_given=True)."))
            farmer_lots.append(lot)

        # 5. Public moderated listing + buyer RFQ
        listing = db.scalar(select(ProductListing).where(ProductListing.title == "[SYNTHETIC] Maharashtra G9 Cavendish Banana (Export Grade A)"))
        if listing is None:
            listing = ProductListing(
                seller_organization_id=fpo_org.id,
                created_by_user_id=fpo_mgr.id,
                pooled_lot_id=pool.id,
                title="[SYNTHETIC] Maharashtra G9 Cavendish Banana (Export Grade A)",
                crop_name="Banana",
                variety="G9 Cavendish",
                category_slug="fresh-fruits",
                grade="Export Grade A",
                available_quantity=Decimal("20.0000"),
                min_order_quantity=Decimal("5.0000"),
                unit="mt",
                price_per_unit=Decimal("395.0000"),
                currency_code="USD",
                origin_country="IN",
                origin_region="Jalgaon, Maharashtra",
                packaging="13.5 kg cartons (illustrative)",
                description="SYNTHETIC FIXTURE — Not a real listing or offer. Pooled from 4 consenting demo growers.",
                status="published",
                moderation_status="approved",
                moderation_notes="Approved synthetic fixture.",
                is_synthetic=True,
            )
            db.add(listing)
            db.flush()

        rfq = db.scalar(select(BuyerRFQ).where(BuyerRFQ.title == "[SYNTHETIC] 20 MT G9 Cavendish Banana to UAE"))
        if rfq is None:
            rfq = BuyerRFQ(
                buyer_organization_id=buyer_org.id,
                created_by_user_id=buyer.id,
                title="[SYNTHETIC] 20 MT G9 Cavendish Banana to UAE",
                crop_name="Banana",
                category_slug="fresh-fruits",
                variety="G9 Cavendish",
                grade_required="Export Grade A",
                quantity_required=Decimal("20.0000"),
                unit="mt",
                target_price_per_unit=Decimal("410.0000"),
                currency_code="USD",
                origin_country_preference="IN",
                destination_country="AE",
                delivery_window_start=today + timedelta(days=14),
                delivery_window_end=today + timedelta(days=45),
                packaging_notes="13.5 kg ventilated cartons (illustrative)",
                description="SYNTHETIC FIXTURE — Illustrative buyer requirement for testing only; not a real importer RFQ.",
                status="quotes_received",
                moderation_status="approved",
                moderation_notes="Approved synthetic fixture.",
                is_synthetic=True,
            )
            db.add(rfq)
            db.flush()

        # 6. Sample request, verification check, collection, inspection
        if db.scalar(select(SampleRequest).where(SampleRequest.rfq_id == rfq.id)) is None:
            db.add(SampleRequest(rfq_id=rfq.id, listing_id=listing.id, buyer_organization_id=buyer_org.id, seller_organization_id=fpo_org.id, requested_by_user_id=buyer.id, quantity=Decimal("13.5000"), unit="kg", status="requested", notes="SYNTHETIC 1-carton sample request.", is_synthetic=True))

        if db.scalar(select(VerificationCheck).where(VerificationCheck.entity_id == fpo_org.id)) is None:
            db.add(VerificationCheck(entity_type="organization", entity_id=fpo_org.id, check_type="fixture_review", source_name="Internal Synthetic Seed", source_url="https://farmerconnect.apeda.gov.in/login/EXPIndex", scope="Pilot demo record only (NOT a government verification).", outcome="pending", recorded_by_user_id=moderator.id, is_official_government_endorsement=False, notes="Independent verification pending real documentation.", is_synthetic=True))

        coll = db.scalar(select(CollectionEvent).where(CollectionEvent.center_name == "[SYNTHETIC] Raver Packhouse Hub"))
        if coll is None:
            coll = CollectionEvent(organization_id=fpo_org.id, pooled_lot_id=pool.id, recorded_by_user_id=fpo_mgr.id, center_name="[SYNTHETIC] Raver Packhouse Hub", measured_weight=Decimal("20000.0000"), unit="kg", crate_count=1481, collected_at=now, notes="SYNTHETIC intake weighing record (4 x 5 MT).", is_synthetic=True)
            db.add(coll)
            db.flush()
            db.add(QualityInspection(organization_id=fpo_org.id, pooled_lot_id=pool.id, collection_id=coll.id, recorded_by_user_id=fpo_mgr.id, inspector_name="Demo QA Operator (Synthetic)", grade_assigned="Export Grade A", passed=True, defect_notes="SYNTHETIC check — zero bruising defects recorded in fixture.", inspected_at=now, is_synthetic=True))

        # 7. Versioned quote, manual order (is_escrow=False), shipment milestone, partner job, 4 farmer settlements
        quote = db.scalar(select(Quote).where(Quote.idempotency_key == "seed-quote-g9-uae-001"))
        if quote is None:
            quote = Quote(
                rfq_id=rfq.id,
                buyer_organization_id=buyer_org.id,
                seller_organization_id=fpo_org.id,
                created_by_user_id=fpo_mgr.id,
                pooled_lot_id=pool.id,
                current_version=2,
                quantity=Decimal("20.0000"),
                unit="mt",
                unit_price=Decimal("395.0000"),
                total_amount=Decimal("7900.0000"),
                currency_code="USD",
                incoterm="FOB",
                valid_until=today + timedelta(days=10),
                notes="SYNTHETIC quote v2 (revised from USD 405/mt).",
                status="accepted",
                accepted_at=now,
                accepted_by_user_id=buyer.id,
                idempotency_key="seed-quote-g9-uae-001",
            )
            db.add(quote)
            db.flush()
            db.add(QuoteVersion(quote_id=quote.id, version_number=1, quantity=Decimal("20.0000"), unit="mt", unit_price=Decimal("405.0000"), total_amount=Decimal("8100.0000"), currency_code="USD", incoterm="FOB", notes="SYNTHETIC initial offer.", created_by_user_id=fpo_mgr.id))
            db.add(QuoteVersion(quote_id=quote.id, version_number=2, quantity=Decimal("20.0000"), unit="mt", unit_price=Decimal("395.0000"), total_amount=Decimal("7900.0000"), currency_code="USD", incoterm="FOB", notes="SYNTHETIC revised offer.", created_by_user_id=fpo_mgr.id))

        order = db.scalar(select(Order).where(Order.order_number == "FTW-SEED-G9-001"))
        if order is None:
            order = Order(
                order_number="FTW-SEED-G9-001",
                quote_id=quote.id,
                rfq_id=rfq.id,
                buyer_organization_id=buyer_org.id,
                seller_organization_id=fpo_org.id,
                pooled_lot_id=pool.id,
                crop_name="Banana",
                quantity=Decimal("20.0000"),
                unit="mt",
                unit_price=Decimal("395.0000"),
                total_amount=Decimal("7900.0000"),
                currency_code="USD",
                incoterm="FOB",
                status="documents_pending",
                is_escrow=False,
                payment_record_status="manual_unverified",
                notes="SYNTHETIC manual order record only — no escrow or payment custody.",
            )
            db.add(order)
            db.flush()
            db.add(OrderStatusEvent(order_id=order.id, actor_user_id=buyer.id, from_status=None, to_status="confirmed", source="manual_record", note="SYNTHETIC order created from quote v2."))
            db.add(ShipmentMilestone(order_id=order.id, recorded_by_user_id=fpo_mgr.id, milestone="Packhouse pre-cooling scheduled", location="Jalgaon, Maharashtra", event_time=now, carrier_note="SYNTHETIC manual milestone — not live carrier telemetry.", source="manual_record", is_verified_live=False))
            db.add(PartnerJob(organization_id=fpo_org.id, order_id=order.id, created_by_user_id=fpo_mgr.id, job_type="packhouse", provider_name="[SYNTHETIC] Demo Cold-Chain Partner", status="scheduled", scheduled_date=today + timedelta(days=9), notes="Illustrative booking only.", is_synthetic=True))

            for idx, f_org in enumerate(farmer_orgs, start=1):
                db.add(
                    SettlementRecord(
                        order_id=order.id,
                        recipient_organization_id=f_org.id,
                        recorded_by_user_id=fpo_mgr.id,
                        accepted_quantity=Decimal("5.0000"),
                        unit="mt",
                        agreed_rate=Decimal("28000.0000"),
                        gross_amount=Decimal("140000.0000"),
                        disclosed_deductions=Decimal("5000.0000"),
                        net_amount=Decimal("135000.0000"),
                        currency_code="INR",
                        payment_status="pending_manual",
                        is_escrow=False,
                        notes=f"SYNTHETIC reconciliation for Demo Farmer {idx} (INR 5,000 disclosed handling deduction).",
                        is_synthetic=True,
                    )
                )

        # 8. Notifications
        if db.scalar(select(Notification).where(Notification.user_id == buyer.id)) is None:
            db.add(Notification(user_id=buyer.id, title="[SYNTHETIC] Pool Ready for Document Review", body="Order FTW-SEED-G9-001 (20 MT G9 Cavendish) is in documents_pending status.", category="order", entity_type="order", entity_id=order.id))
        if db.scalar(select(Notification).where(Notification.user_id == farmer.id)) is None:
            db.add(Notification(user_id=farmer.id, title="[SYNTHETIC] 5 MT Allocated to UAE Pool", body="Your consented 5 MT G9 Cavendish lot is reconciled under FTW-SEED-G9-001.", category="pooling", entity_type="pooled_lot", entity_id=pool.id))

        db.commit()
        print(
            "Seed complete (SYNTHETIC Maharashtra -> UAE G9 Cavendish fixture: 4 x 5 MT = 20 MT pool).\n"
            f"  - {farmer.email} (farmer)\n"
            f"  - {fpo_mgr.email} (fpo_manager)\n"
            f"  - {buyer.email} (buyer)\n"
            f"  - {moderator.email} (moderator)\n"
            f"  - {admin.email} (admin)\n"
            f"  - Official sources seeded: {len(OFFICIAL_SOURCES)}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    seed()
