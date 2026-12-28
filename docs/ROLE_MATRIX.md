# Role & Permission Matrix — Farmer-to-World

**Last Updated:** 2026-12-27  
**Enforcement Principle:** **Server-side enforcement only.** Frontend tab/route visibility is convenience UX; FastAPI validates authenticated identity, organization membership, role, tenant ownership, and moderation state on every protected endpoint.

---

## 1. Platform Roles

| Role | Self-Registration Allowed? | Scope & Primary Responsibilities |
|------|----------------------------|----------------------------------|
| `farmer` | Yes | Private farm profiles, own crop lots, publish requests, view matching RFQs, consent to FPO pooling, view assigned orders/settlements, messaging, report/block. |
| `fpo_manager` | Yes | Manage own FPO org, member listing, review & pool consented member lots (anti-oversell), collection/grading records, export/bulk quotes, member reconciliation ledger. |
| `exporter` | Yes | Market authorized org stock, submit versioned quotes, manage orders & trade document metadata (`unverified_user_upload`), manual shipment milestones. |
| `buyer` | Yes | Post genuine RFQs, search moderated listings, save suppliers, request samples, compare & accept versioned quotes atomically, view own orders, messaging, report/block. |
| `service_partner` *(logistics/warehouse/lab — org-scoped job access)* | Managed / Planned | Scoped partner jobs only (`/api/v1/partners/jobs`); zero access to unrelated private trade data. |
| `moderator` | **NO** (admin/seed only) | Review queues (listings, RFQs, reports, disputes), auditable moderation decisions; cannot silently assume system admin privileges. |
| `admin` | **NO** (admin/seed only) | Full moderation, verifications, official source registry, audit logs. *Note: Admin MFA required prior to live production launch.* |

## 2. Endpoint Permission Matrix (Core & Phase 2)

| Capability | Public (Anon) | `farmer` | `fpo_manager` | `exporter` | `buyer` | `moderator` / `admin` |
|------------|---------------|----------|---------------|------------|---------|-----------------------|
| Browse **approved** public listings (`GET /listings`) | Read | Read | Read | Read | Read | Read (all statuses via `/admin`) |
| Browse open/approved RFQs (`GET /rfqs`) | Read (moderated) | Read | Read | Read | Read (own + moderated) | Read (all via `/admin`) |
| Register / Login / Refresh / Logout / Reset / Verify | Public | Own | Own | Own | Own | Own |
| Delete own account (`DELETE /api/v1/auth/account`) | — | Own | Own | Own | Own | Own (policy-controlled) |
| Farms & Crop Lots CRUD (`/farms`, `/lots`) | — | Own org | Own org | Own org | — | Audit read |
| Publish lot / Create listing | — | Own org (enters moderation) | Own org | Own org | — | Approve/Reject via `/admin` |
| FPO Pooling & Contributions (`/pooled-lots`) | — | Contribute own lot w/ consent | Manage own pool; cross-org lot requires caller membership in `lot.organization_id` (`#14` fix!) | Same check | — | Audit read |
| Create / Close RFQ (`/rfqs`) | — | — | — | — | Own org | Moderate via `/admin` |
| Deterministic Matches (`/matches/*`) | — | Own lots | Own org | Own org | Own RFQs | Audit read |
| Quotes (`/quotes`, `/revise`, `/submit`, `/accept`) | — | Own seller org | Own seller org (validates lot/pool ownership `#14`!) | Own seller org | Accept/Reject own RFQ quotes | Audit read |
| Orders (`/orders`, `/status`, `/settlements`) | — | Own / contributed | Own org | Own org | Own buyer org | Dispute review |
| Messages (`/conversations`, `/messages`) | — | Participant only + block check | Participant only + block check | Participant only + block check | Participant only + block check | On report only |
| Documents metadata (`/documents`) | — | Entity owner/participant only (`#14` fix!) | Entity owner/participant only | Entity owner/participant only | Entity owner/participant only | Audit read |
| Reports & Blocks (`/reports`, `/blocks`) | — | Submit / Manage own | Submit / Manage own | Submit / Manage own | Submit / Manage own | Review all reports via `/admin` |
| Samples / Saved Suppliers | — | View own | View own | View own | Create/manage own | Audit read |
| Verifications / Sources (`/verifications`, `/sources`) | Read public sources | Read | Read | Read | Read | Create / manage |
| Moderation & Audit Logs (`/admin/*`) | — | **403** | **403** | **403** | **403** | Allowed (audited) |

## 3. Known Pre-Launch Authorization Limitation
- **Org member addition (`POST /api/v1/organizations/{id}/members`):** Currently supports direct email-based membership addition without a double-opt-in invitation token workflow (noted in `backend/app/accounts/router.py` docstring, neutral missing-user error added in `#14`). Upgrade to consent-verified invites before public onboarding.
- **Admin MFA & Dual-Reviewer Separation:** Required prior to production launch; not yet implemented in local alpha.
