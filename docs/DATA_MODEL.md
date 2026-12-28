# Data Model & ERD — Farmer-to-World

**Last Updated:** 2026-12-27  
**ORM / Migrations:** SQLAlchemy 2 + Alembic (PostgreSQL-first; SQLite 3 dev/test fallback only)  
**Table Count Verified in `backend/app/**/models.py` & LIVE PostgreSQL 16 (`#67`):** **39 application tables** (`40` in PG16 including `alembic_version`).  
**Alembic Revision Chain:** `345d0301400a` (24 tables) → `2f3ef5dba700` (+13 tables) → **`9cab53362cfd`** (`stage3 invites mfa saved searches`, +2 tables + `users.mfa_enabled` & `mfa_secret` encrypted at rest; roundtrip verified on PG16.16, exit 0).

---

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "rotates"
    users ||--o{ password_reset_tokens : "requests"
    users ||--o{ email_verification_tokens : "verifies"
    users ||--o{ organization_memberships : "belongs"
    organizations ||--o{ organization_memberships : "has"
    organizations ||--o{ org_invites : "invites"
    organizations ||--o{ farms : "owns"
    farms ||--o{ crop_lots : "produces"
    crop_categories ||--o{ crop_varieties : "contains"
    crop_lots ||--o{ inventory_ledger_entries : "records"
    crop_lots ||--o{ product_listings : "published_as"
    organizations ||--o{ pooled_lots : "aggregates"
    pooled_lots ||--o{ lot_contributions : "pools"
    crop_lots ||--o{ lot_contributions : "contributes"
    organizations ||--o{ buyer_rfqs : "posts"
    buyer_rfqs ||--o{ quotes : "receives"
    quotes ||--o{ quote_versions : "tracks"
    quotes ||--o| orders : "accepts_once"
    orders ||--o{ order_status_events : "logs"
    orders ||--o{ shipment_milestones : "tracks_manual"
    orders ||--o{ disputes : "has"
    orders ||--o{ settlement_records : "reconciles_manual"
    orders ||--o{ partner_jobs : "assigns"
    conversations ||--o{ conversation_participants : "includes"
    conversations ||--o{ messages : "contains"
    users ||--o{ content_reports : "files"
    users ||--o{ user_blocks : "blocks"
    organizations ||--o{ saved_suppliers : "saves"
    users ||--o{ saved_searches : "alerts"
    crop_lots ||--o{ collection_events : "measured_in"
    collection_events ||--o{ quality_inspections : "graded_in"
```

## 2. Exact SQLAlchemy Table Inventory (39 Application Tables)

| Domain Module | Tables (`__tablename__`) | Migration Stage |
|---------------|--------------------------|-----------------|
| `auth` (4) | `users` (incl. `email_verified`, `mfa_enabled`), `refresh_tokens`, `password_reset_tokens`, `email_verification_tokens` | Phase 1 (2) + Phase 2 (2) + Stage 3 cols |
| `accounts` (3) | `organizations`, `organization_memberships`, `org_invites` | Phase 1 (2) + Stage 3 (1) |
| `catalog` (3) | `crop_categories`, `crop_varieties`, `product_listings` | Phase 1 |
| `farms` (3) | `farms`, `crop_lots`, `inventory_ledger_entries` | Phase 1 |
| `fpo` (2) | `pooled_lots`, `lot_contributions` | Phase 1 |
| `rfq` (1) | `buyer_rfqs` | Phase 1 |
| `quotes` (2) | `quotes`, `quote_versions` | Phase 1 |
| `orders` (2) | `orders`, `order_status_events` | Phase 1 |
| `messages` (3) | `conversations`, `conversation_participants`, `messages` | Phase 1 |
| `moderation` (2) | `content_reports`, `user_blocks` | Phase 1 |
| `documents` (1) | `document_records` (metadata + SHA-256 + random UUID private storage key) | Phase 1 + Stage 3 upload |
| `admin` (1) | `audit_logs` | Phase 1 |
| `trade` (12) | `sample_requests`, `verification_checks`, `shipment_milestones`, `disputes`, `notifications`, `official_sources`, `collection_events`, `quality_inspections`, `partner_jobs`, `settlement_records`, `saved_suppliers`, `saved_searches` | Phase 2 (11) + Stage 3 (1) |

## 3. Non-Negotiable Data Invariants
- **Decimal precision:** Quantities, rates, deductions, and net amounts use `Numeric(18,4)` — never binary float.
- **Explicit units & currencies:** `unit` (`kg`, `mt`, `crate`, `box`) and `currency_code` explicitly stored; matcher handles explicit `kg ↔ mt` conversion.
- **Anti-oversell & ledger integrity:** Immutable `inventory_ledger_entries`; atomic conditional `UPDATE` + `SELECT FOR UPDATE` on PostgreSQL prevents concurrent double-allocation.
- **Explicit consent:** `lot_contributions` requires `consent_given = true` and cross-org membership verification (`#14`).
- **Idempotency:** `crop_lots.client_draft_id` prevents duplicate offline syncs; `quotes/{id}/accept` guarantees single `orders` creation per accepted quote.
- **Honest flags:** `orders.is_escrow = false`, `settlement_records.is_escrow = false`, `shipment_milestones.is_verified_live = false`, `document_records.verification_status = "unverified_user_upload"`, `verification_checks.is_official_government_endorsement = false`.
- **Anonymization on deletion:** `DELETE /api/v1/auth/account` disables the user, revokes all `refresh_tokens`, and anonymizes PII (`email` → `deleted+<id>@deleted.invalid`) while preserving ledger/order/audit referential integrity.
