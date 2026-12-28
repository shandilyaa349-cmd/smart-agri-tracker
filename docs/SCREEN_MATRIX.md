# Screen Matrix — All 92 Planned Requirements (`SCR-001`–`SCR-092`)

**Last Updated:** 2026-12-28 (synced with Stage 3 `@backend` `#67`, `@mobile` `#68`, `@verifier` `#69`, and `@web-app` `#70`)  
**Source Inventory:** `FARMER_TO_WORLD_MASTER_PROMPT.md §13` (planned functional templates — **NOT** a claim that all 92 are deployed live!).  
**Status Legend:** `IMPLEMENTED` (verified working locally via PG16 API and/or Playwright E2E) | `PARTIAL` (implemented locally on one surface, or uses local dev adapter / metadata-only / simplified UI) | `NOT_STARTED` | `BLOCKED`

> All "IMPLEMENTED" statuses reflect **local VM verification only** (NOT hosted staging/production). Live HTTPS hosting, real SMTP/SMS, S3 binary uploads, and physical Android hardware testing remain pending.

---

## Public Marketplace (12: `SCR-001`–`SCR-012`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-001 | Home | Public | `/` (`/policy/index.html`) | Auth/role entry | 1 | IMPLEMENTED | E2E `public_marketplace_responsive_rtl` PASS (`home-desktop.png`, `home-mobile-390.png`, `home-rtl-ar.png`) |
| SCR-002 | Browse categories | Public | `/categories` + `/catalog` | Discover tab | 1 | IMPLEMENTED | Dedicated `/categories` route (`#70`) + E2E `/catalog` PASS (`catalog-search.png`) |
| SCR-003 | Category listing | Public | `/catalog?category=...` | Discover tab | 1 | IMPLEMENTED | E2E PASS (`catalog-search.png`) |
| SCR-004 | Search products | Public | `/catalog?q=...` | Discover tab | 1 | IMPLEMENTED | E2E search (`Cavendish`) + Saved Searches (`#70`) PASS; Mobile Discover (`#11`) |
| SCR-005 | Product and lot detail | Public | `/listings/[id]` | Discover detail | 1 | IMPLEMENTED | E2E `/listings/[id]` PASS (`#44`) |
| SCR-006 | Supplier/FPO directory | Public | `/suppliers` | — | 2 | IMPLEMENTED | E2E `/suppliers` PASS (`#44`); links to `/suppliers/[id]` (`#70`) |
| SCR-007 | Supplier storefront | Public | `/suppliers/[id]` | — | 2 | IMPLEMENTED | Stage 3 E2E PASS (`#73`, desktop overflow OK) |
| SCR-008 | Buyer demand marketplace | Public/Role | `/demands` | Farmer Buyers tab | 1 | IMPLEMENTED | E2E `/demands` PASS (`#44`); Mobile Buyers tab (`#11`) |
| SCR-009 | RFQ detail | Public/Role | `/demands/[id]` | Farmer Buyers detail | 1 | IMPLEMENTED | E2E `/demands/[id]` PASS (`#44`) |
| SCR-010 | Country trade page | Public | `/lanes/[code]` (`in-ae`) | — | 3 | IMPLEMENTED | E2E `/lanes/in-ae` PASS (`#44`, illustrative Maharashtra→UAE lane) |
| SCR-011 | About & how it works | Public | `/about` | Profile links | 1 | IMPLEMENTED | E2E `/about` PASS (`#44`, honest facilitator model) |
| SCR-012 | Help and policy center | Public | `/privacy`, `/terms`, `/support`, `/delete-account` (`/policy/*.html`) | Profile links | 1 | PARTIAL | Local E2E PASS (`delete-account.png`, zero 404s `#44`); live HTTPS **BLOCKED** |

## Identity & Account (9: `SCR-013`–`SCR-021`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-013 | Role selection | Public | `/auth/register` | Auth screen | 1 | IMPLEMENTED | E2E register (`#44`); Mobile (`#11`) |
| SCR-014 | Sign up | Public | `/auth/register` | Auth screen | 1 | IMPLEMENTED | E2E `auth_flows` PASS (`#44`); PG16 API (`#33`) |
| SCR-015 | Login | Public | `/auth/login` | Auth screen | 1 | IMPLEMENTED | E2E `auth_flows` PASS incl. invalid 401 state (`#44`) |
| SCR-016 | Contact verification | User | `/auth/verify-email` | — | 2 | PARTIAL | HTTP 200 + real SMTP adapter built (`#67`); external SMTP host not configured |
| SCR-017 | Forgot password | Public | `/auth/forgot-password` | Login modal (`#68`) | 2 | PARTIAL | E2E PASS (`#44`); real SMTP wire-protocol PASS (`#67`); external host pending |
| SCR-018 | Reset password | Public | `/auth/reset-password` | Login modal (`#68`) | 2 | IMPLEMENTED | E2E `auth_flows` PASS (`#44`); Mobile modal added (`#68`) |
| SCR-019 | Organization onboarding | User | `/settings` (Invites) | Profile / Register | 1 | IMPLEMENTED | Double-opt-in `org_invites` API (`#67`, `#69`) + Web UI (`#70`) |
| SCR-020 | Profile and security settings | User | `/settings`, `/delete-account` | Profile (i18n/Delete) | 1 | IMPLEMENTED | TOTP MFA UI (`#70`) + API (`#67`, `#69`), Mobile Delete + `EN/HI/MR/AR` (`#68`) |
| SCR-021 | Logout confirmation/session-expired | User | `/auth/login` / Header | Session-expired recovery | 1 | IMPLEMENTED | E2E logout PASS (`#44`); Mobile (`#11`); PG16 atomic refresh race PASS (`#33`) |

## Buyer Workspace (11: `SCR-022`–`SCR-032`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-022 | Buyer dashboard | Buyer | `/buyer` | Discover tab | 1 | IMPLEMENTED | E2E `buyer_journey` PASS (`buyer-rfq-quotes.png`, `#44`, `#45`) |
| SCR-023 | Post requirement | Buyer | `/buyer` (Post RFQ) | My Requests tab | 1 | IMPLEMENTED | Fixed `organization_id` bug `E2E-003`; E2E PASS (`#44`) |
| SCR-024 | My RFQs | Buyer | `/buyer` (My RFQs) | My Requests tab | 1 | IMPLEMENTED | E2E PASS (`#44`); Mobile (`#11`) |
| SCR-025 | Edit/renew requirement | Buyer | `/buyer` (RFQ actions) | My Requests (close) | 1 | PARTIAL | API `PATCH /rfqs/{id}` & `/close` |
| SCR-026 | Matching suppliers | Buyer | `/buyer` (Matches) | My Requests matches | 1 | IMPLEMENTED | E2E deterministic matcher (`ai_used: false`, `#44`) |
| SCR-027 | Quote inbox | Buyer | `/buyer` (Quotes) | Quotes tab | 1 | IMPLEMENTED | E2E PASS (`#44`); Mobile (`#11`) |
| SCR-028 | Compare quotes | Buyer | `/buyer` (Compare & Accept) | Quotes tab | 1 | IMPLEMENTED | E2E accepted quote → order `FTW-20261228-7FF9E0` (`is_escrow: false`, `#44`, `#45`) |
| SCR-029 | Saved suppliers | Buyer | `/buyer` (Saved Suppliers) | — | 2 | PARTIAL | API `/saved-suppliers` tested on PG16 (`#33`); Web UI built (`#35`) |
| SCR-030 | Supplier inquiry | Buyer | `/trade` (Messages) | Messages tab | 1 | IMPLEMENTED | E2E `shared_trade_journey` (`message_sent: true`, `#44`) |
| SCR-031 | Sample request | Buyer | `/buyer` (Samples) | — | 2 | PARTIAL | API `/samples` + `SEC-006` fix verified PG16 (`#37`); Web UI built |
| SCR-032 | Buyer procurement history | Buyer | `/buyer` (Procurement) | Quotes / Orders | 1 | IMPLEMENTED | Reads `/orders` (`is_escrow: false`, E2E `#44`) |

## Farmer Workspace (12: `SCR-033`–`SCR-044`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-033 | Farmer dashboard | Farmer | `/farmer` | Home tab | 1 | IMPLEMENTED | E2E `farmer_journey` PASS (`farmer-dashboard.png`, `#44`) |
| SCR-034 | Farm profile | Farmer | `/farmer` (Farms) | Profile / My Crop | 1 | IMPLEMENTED | E2E created farm persisted across reload (`#44`) |
| SCR-035 | Add crop availability | Farmer | `/farmer` (Add Lot) | My Crop (offline draft) | 1 | IMPLEMENTED | E2E lot persisted across reload (`#44`); Mobile offline queue (`#11`) |
| SCR-036 | Edit crop lot | Farmer | `/farmer` (Edit Lot) | My Crop tab | 1 | IMPLEMENTED | Inline Edit Lot (`PATCH /api/v1/lots/{id}`) built (`#70`) + Mobile (`#11`) |
| SCR-037 | Photo/voice assisted listing | Farmer | `/farmer` (Assisted Draft) + `/intelligence` | Trade Tools (`#68`) | 3 | PARTIAL | Text-only deterministic draft requiring explicit farmer review (`#68`, `#70`); voice/camera binary **NOT_STARTED** |
| SCR-038 | Live inventory | Farmer | `/farmer` (Live Inventory) | My Crop tab | 1 | IMPLEMENTED | Ledger-backed lots; E2E PASS (`#44`) |
| SCR-039 | Harvest calendar | Farmer | `/farmer` (Calendar) | — | 2 | PARTIAL | Derived from `harvest_date`/`expiry_date` |
| SCR-040 | Matching buyer requirements | Farmer | `/farmer` (Matching RFQs) | Buyers tab | 1 | IMPLEMENTED | E2E PASS (`#44`); Mobile (`#11`) |
| SCR-041 | Create offer | Farmer | `/farmer` (Offers/Quotes) | Buyers tab quote | 1 | IMPLEMENTED | API `POST /quotes` verified PG16 (`#33`); Web built (`#35`) |
| SCR-042 | My offers | Farmer | `/farmer` (Offers/Quotes) | Buyers / Quotes | 1 | IMPLEMENTED | Versioned quotes |
| SCR-043 | Collection schedule | Farmer | `/farmer` (Collections) + `/fpo` | FPO Lots (`#68`) | 2 | IMPLEMENTED | Web Collections tab (`#70`) + Mobile summary (`#68`) + PG16 API (`#33`) |
| SCR-044 | My settlements | Farmer | `/farmer` (Settlements) | — | 2 | PARTIAL | Manual records (`is_escrow: false`); `SEC-007` verified PG16 (`#37`) |

## FPO / Exporter Workspace (11: `SCR-045`–`SCR-055`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-045 | FPO dashboard | FPO | `/fpo` | Lots tab | 1 | IMPLEMENTED | E2E `fpo_journey` PASS (`fpo-pooling.png`, `#44`) |
| SCR-046 | Member directory/invite | FPO | `/fpo` (Members & Invites) | Members tab | 1 | IMPLEMENTED | Double-opt-in `org_invites` API (`#67`, `#69`) + Web UI (`#70`) |
| SCR-047 | Member lot approval | FPO | `/fpo` (Pooling) | Lots tab | 1 | IMPLEMENTED | Cross-org guard `SEC-001` verified (`#15`, `#37`) |
| SCR-048 | Pooling and allocation | FPO | `/fpo` (Pooling) | Lots tab | 1 | IMPLEMENTED | E2E 20 MT pooled lot (`4×5 MT`, `#44`); PG16 race test PASS (`#33`) |
| SCR-049 | Collection center | FPO | `/fpo` (Collections) | Lots summary (`#68`) | 2 | PARTIAL | API `/collections` PG16 PASS (`#33`) + Mobile summary (`#68`) |
| SCR-050 | Quality grading | FPO | `/fpo` (Grading) | Lots summary (`#68`) | 2 | PARTIAL | API `/inspections` + `SEC-005` PG16 PASS (`#37`) + Mobile summary (`#68`) |
| SCR-051 | Packhouse and cold chain | FPO | `/partners` | — | 3 | PARTIAL | Modeled via `partner_jobs` (`#70`); cold-chain IoT **NOT_STARTED** |
| SCR-052 | Exporter profile | Exporter | `/settings` / `/suppliers/[id]` | Profile tab | 2 | PARTIAL | Org profile & storefront fields |
| SCR-053 | Export RFQ/quotes | Exporter | `/demands` / `/farmer` | Buyers / Quotes | 1 | PARTIAL | Shared quote flow |
| SCR-054 | Aggregated stock catalog | FPO | `/fpo` (Aggregated) | Lots tab | 2 | IMPLEMENTED | Reads `/pooled-lots`; E2E PASS (`#44`) |
| SCR-055 | Member ledger and payout reconciliation | FPO | `/fpo` (Member Ledger) | Ledger tab | 1 | IMPLEMENTED | E2E ledger PASS (`#44`); manual reconciliation (`is_escrow: false`) |

## Shared Trade Workflows (12: `SCR-056`–`SCR-067`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-056 | Inbox / messages | All | `/trade` (Inbox) | Messages tab | 1 | IMPLEMENTED | E2E `shared_trade_journey` PASS (`trade-workspace.png`, `#44`) |
| SCR-057 | Conversation | All | `/trade` (Thread) | Messages tab | 1 | IMPLEMENTED | E2E `message_sent: true` (`#44`); participant isolation + blocks |
| SCR-058 | Quote detail | Trade | `/buyer` / `/farmer` | Quotes tab | 1 | IMPLEMENTED | Versioned quotes |
| SCR-059 | Negotiation history | Trade | `/buyer` / `/farmer` | Quotes versions | 1 | PARTIAL | `quote_versions` table |
| SCR-060 | Purchase order | Trade | `/trade` (Orders) | FPO Orders tab | 1 | IMPLEMENTED | Manual record only (`is_escrow: false`, E2E `#44`) |
| SCR-061 | Order detail | Trade | `/trade` (Orders) | FPO Orders tab | 1 | IMPLEMENTED | Status transition events |
| SCR-062 | Document vault | Trade | `/trade` (Documents) | — | 2 | IMPLEMENTED | Real multipart upload/download (PDF/JPEG/PNG/WEBP, 10 MB, SHA-256, `nosniff`, `unverified_user_upload`, `#67`, `#69`, `#70`); S3/AV pending |
| SCR-063 | Shipment milestones | Trade | `/trade` (Shipments) | — | 2 | IMPLEMENTED | E2E `milestone_saved: true` (`is_verified_live: false`, `#44`) |
| SCR-064 | Inspection evidence | Trade | `/fpo` (Grading) | — | 2 | PARTIAL | `quality_inspections` metadata |
| SCR-065 | Claims and disputes | Trade | `/trade` (Disputes) | — | 2 | IMPLEMENTED | E2E `dispute_saved: true` (`#44`) |
| SCR-066 | Trade alerts | All | `/trade` (Notifications) | — | 2 | IMPLEMENTED | E2E notifications tab PASS (`#44`) |
| SCR-067 | Activity/audit history | Trade/Admin | `/trade` / `/admin` | Lot ledger | 1 | IMPLEMENTED | E2E Audit Logs PASS (`#44`) |

## AI & Trade Intelligence (8: `SCR-068`–`SCR-075`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-068 | ASK assistant | All | `/intelligence` | — | 3 | IMPLEMENTED | Deterministic-local hub (`paid_api_required: false`, E2E `#44`) |
| SCR-069 | Research jobs/history | All | `/intelligence` (Research) | — | 3 | PARTIAL | API `POST /ai/research` PG16 PASS (`#33`); Web built |
| SCR-070 | Evidence/source viewer | All | `/intelligence` / `/admin` | — | 3 | IMPLEMENTED | E2E Official Source Registry PASS (`#44`) |
| SCR-071 | Market demand and trade statistics | All | `/intelligence` / `/lanes/[code]` | — | 3 | NOT_STARTED | No live UN Comtrade/FAOSTAT feed configured |
| SCR-072 | Market price dashboard | All | `/intelligence` | — | 3 | NOT_STARTED | No authorized live price feed configured |
| SCR-073 | Country/product compliance checklist | All | `/intelligence` (Compliance) | — | 3 | IMPLEMENTED | E2E PASS (`#44`); deterministic checklist |
| SCR-074 | Prospect shortlist / CRM | Admin/Exp | `/intelligence` | — | 3 | NOT_STARTED | No unconsented contact scraping allowed |
| SCR-075 | Export report generator | All | `/intelligence` (Report) | — | 3 | PARTIAL | API `POST /ai/report` PG16 PASS (`#33`); PDF export deferred |

## Service Partners (6: `SCR-076`–`SCR-081`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-076 | Logistics partner dashboard | Partner | `/partners` (Overview) | — | 3 | IMPLEMENTED | Expanded `/partners` tabs built (`#70`, API PG16 PASS `#33`) |
| SCR-077 | Freight request and quote | Partner | `/partners` (Freight) | — | 3 | PARTIAL | Manual coordination tab (`#70`); no live carrier API |
| SCR-078 | Warehouse capacity and bookings | Partner | `/partners` (Warehouse) | — | 3 | PARTIAL | Manual cold-chain/warehouse tab (`#70`) |
| SCR-079 | Inspection/lab request | Partner | `/partners` (Lab) | — | 3 | PARTIAL | Manual lab/inspection tab (`#70`) |
| SCR-080 | Service job tracking | Partner | `/partners` (All Jobs) | — | 3 | PARTIAL | Manual job status (`#70`) |
| SCR-081 | Partner service profile | Partner | `/partners` (Service Profile) | — | 3 | PARTIAL | Profile tab built (`#70`) |

## Admin / Operations (11: `SCR-082`–`SCR-092`)

| ID | Screen Name | Role | Web Route | Mobile Target | Phase | Status | Evidence / Notes |
|----|-------------|------|-----------|---------------|-------|--------|------------------|
| SCR-082 | Admin dashboard | Admin/Mod | `/admin` | — | 1 | IMPLEMENTED | E2E `admin_moderation_journey` PASS (`admin-moderation.png`, `#44`) |
| SCR-083 | User/organization review | Admin/Mod | `/admin` (Users & Orgs) | — | 2 | PARTIAL | Users & Orgs Review panel built (`#70`); full KYC workflow deferred |
| SCR-084 | Verification queue | Admin/Mod | `/admin` (Verifications) | — | 2 | IMPLEMENTED | Verification Creator built (`#70`) + API PG16 PASS (`#33`) |
| SCR-085 | Listing moderation | Admin/Mod | `/admin` (Listings) | — | 1 | IMPLEMENTED | E2E PASS (`admin-moderation.png`, `#44`) |
| SCR-086 | RFQ moderation | Admin/Mod | `/admin` (RFQs) | — | 1 | IMPLEMENTED | E2E PASS (`#44`) |
| SCR-087 | Dispute queue | Admin/Mod | `/admin` (Disputes) | — | 2 | IMPLEMENTED | Resolution actions (`PATCH /disputes/{id}`) built (`#70`) + PG16 API (`#33`) |
| SCR-088 | Compliance rule management | Admin | `/admin` (Compliance Rules) | — | 3 | PARTIAL | Reference table built (`#70`); dynamic rule editor deferred |
| SCR-089 | Source registry | Admin/Mod | `/admin` (Official Sources) | — | 2 | IMPLEMENTED | E2E PASS (`#44`, 8 official sources seeded) |
| SCR-090 | Integration status | Admin | `/admin` (Integrations) | — | 3 | IMPLEMENTED | Live `GET /api/v1/integration-status` (`#67`, `#69`, `#70`) |
| SCR-091 | Analytics | Admin | `/admin` (Analytics) | — | 3 | PARTIAL | Honest real DB counts panel only (`#70`); zero fake charts |
| SCR-092 | Audit logs & risk controls | Admin/Mod | `/admin` (Audit Logs) | — | 1 | IMPLEMENTED | E2E PASS (`#44`) |
