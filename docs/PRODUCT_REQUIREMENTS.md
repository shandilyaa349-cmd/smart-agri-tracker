# Product Requirements Document — Farmer-to-World

**Last Updated:** 2026-12-27  
**Working Title:** Farmer-to-World (brand not finalized; trademark clearance pending)  
**Repository:** `/home/antigravity/shandilyaa349-cmd/smart-agri-tracker` (completely independent of `AGROVERSE-AI-` and `agroverse-mobile-testers`)

---

## 1. Vision & Operating Model

Farmer-to-World is an agriculture-only, India-first and globally extensible B2B marketplace where **farmers and Farmer Producer Organizations (FPOs) register available harvests** and **domestic and overseas buyers register genuine purchase requirements (RFQs)**.

**Operating principle (adapted from the NDDB Anand Pattern three-tier structure):**
1. **Individual Farmer / Member:** Voluntarily registers farm profile and crop availability (retains selling decisions and explicit consent before pooling).
2. **FPO / Collection Hub:** Aggregates compatible member lots with explicit consent, checks collection weights and grades, and prevents double-counting / overselling.
3. **Verified Supplier / Exporter & Global Buyer:** Markets bulk stock to registered buyers, compares versioned quotes, agrees on terms, and coordinates documents, shipment milestones, and manual reconciliation.
4. **Platform Facilitator Role:** Starts strictly as a facilitator — **not** an inventory owner, statutory cooperative, exporter of record, lender, or escrow custodian. Core registration, listing, search, RFQ, matching, and mutual enquiries are free.

## 2. Pilot Target (Illustrative — Not a Confirmed Commercial Deal)
- **Corridor:** Maharashtra, India → UAE
- **Primary Crop:** G9 Cavendish banana (4 consenting farmers × 5 mt = 20 mt pooled lot; buyer 20 mt RFQ)
- **Category Policy:** Agriculture-only (fruits, vegetables, grains, rice, pulses, spices, oilseeds, nuts, seeds, permitted agricultural produce).

## 3. Core Functional Scope

| Area | Stage 1 (Core Vertical Slice) | Stage 2 (Android-First & Ops) | Stage 3 (Global Coordination & Intelligence) |
|------|-------------------------------|-------------------------------|----------------------------------------------|
| **Identity & Access** | Register, login, refresh rotation, logout, role selection, tenant isolation, account deletion | Password reset, email verification (local dev adapter), org onboarding | Admin MFA, double-opt-in org invites (deferred) |
| **Supply & Pooling** | Farms, crop lots (`Numeric(18,4)`, explicit units), immutable ledger, FPO pooling w/ consent & anti-oversell | Offline mobile drafts + sync retry, collection weights, quality grading | Harvest calendar, packhouse/cold chain records |
| **Demand & Matching** | Public moderated listings, buyer RFQs, deterministic rule-based matching (`ai_used: false`) | Saved suppliers, sample requests | Country trade lanes, HS/compliance checklists |
| **Trade Workflows** | Versioned quotes, atomic idempotent accept → single manual order (`is_escrow: false`), participant-isolated messages, document metadata (`unverified_user_upload`) | Manual shipment milestones (`is_verified_live: false`), claims/disputes, trade alerts, farmer settlements | S3 binary doc uploads, authorized live carrier/customs APIs (disabled pending approval) |
| **Safety & Admin** | UGC report, user block, moderator review queues, audit logs | Official source registry (APEDA/SFAC/DGFT/NDDB/UN Comtrade/FAOSTAT), verifications | Integration status, analytics, load/security hardening |
| **Trade Intelligence** | — | — | 8 deterministic-local `/api/v1/ai/*` modules (`paid_api_required: false`, human-review enforced, prompt-injection hardened) |

## 4. Non-Negotiable Product Invariants
1. **Zero Fabrication:** No fake buyers, fake orders, fake live counters, fake testimonials, fake OTP delivery, or fake government-verified badges.
2. **Explicit Precision:** Decimal quantities (`Numeric(18,4)`), explicit metric units (`kg`, `mt`, `crate`, `box`), explicit currency codes, harvest/expiry dates, timezone-aware UTC timestamps.
3. **Anti-Oversell & Consent:** Pooled lots reconcile with member contributions (`consent_given: true` required) using transactional DB guards and idempotency keys.
4. **No Payment Custody / Escrow:** All order and settlement statuses are **manual records only** (`is_escrow: false`).
5. **No Mandatory Paid AI:** Registration, catalog, search, RFQ, deterministic matching, quotes, and the 8 local intelligence helpers require zero paid LLM API keys.
6. **Privacy & Safety:** Tenant-isolated private farms/RFQs/documents/chats; UGC report + block + moderation; in-app and web account deletion (`DELETE /api/v1/auth/account`).
7. **Accessibility & Localization Readiness:** WCAG AA contrast, ≥ 44px touch targets, non-color status badges, English-first with `EN` / `HI` / `MR` / `AR` (RTL) switcher foundation.

## 5. Out of Scope / Deferred Behind Explicit Approval
- Live payment gateways, escrow, cross-border FX settlement.
- Paid SMS OTP providers or live SMTP delivery (local dev adapter only).
- Real S3/object-storage binary uploads & antivirus scanning.
- Automated outbound marketing email/calling or scraping private contacts.
- Trademark clearance, legal entity formation, and statutory cooperative bylaws.
- Fine-tuned ML models (e.g., Unsloth — not installed or trained).

## 6. Success Metrics (To Measure Only After Real Pilot Activity)
Active verified farmer lots, valid buyer RFQs, % matched to in-window supply, quotes per eligible RFQ, order fulfillment/rejection rate, median farmer net return vs agreed baseline, time to confirmed payment, repeat buyer rate, and user complaints.
