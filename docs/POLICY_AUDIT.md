# Policy & Regulatory Audit — Farmer-to-World

**Audit Date:** 2026-12-27  
**App Working Title:** Farmer-to-World (trademark clearance pending)  
**Target Android Package (placeholder):** `com.farmertoworld.marketplace`  
**Audit Scope:** Google Play 2026/2027 compliance policies, India DPDP Act 2023 & DPDP Rules 2025, and agricultural/trade platform reference boundaries.

> **Accuracy Notice:** This document distinguishes verified policy requirements (checked 2026-12-27) from items that still require **live hosting**, **owner Play Console setup**, **physical hardware/emulator testing**, or **qualified legal counsel review**. Nothing in this file constitutes legal advice or Google Play approval.

---

## 1. Google Play & Android Official Policy Audit (2026 / Early 2027)

Note on reference set: The workspace prompt references eight core official Google Play / Android policy areas, supplemented by the upcoming technical quality notice surfaced during the Android policy check (`answer/17492799`). Verification sources below reflect live fetch/search performed on 2026-12-27 (`@android-build` board post #8 and `@docs-compliance` search verification).

| # | Policy Area | Official Reference URL | Current Verified Requirement (as of Dec 2026) | Farmer-to-World Status | Evidence / Remaining Action |
|---|-------------|------------------------|------------------------------------------------|------------------------|-----------------------------|
| 1 | **Target API Level** | https://developer.android.com/google/play/requirements/target-sdk and https://support.google.com/googleplay/android-developer/answer/11926878 | Since **Aug 31, 2026**, new apps and app updates must target **Android 16 (API 36)+** (Wear OS/Automotive: API 35; TV/XR: API 34). Existing apps must target API 35+ to remain discoverable on newer Android versions. | **VERIFIED (BUILD / `aapt2`)** | `compileSdkVersion=36`, `targetSdkVersion=36`, `minSdkVersion=24` verified by `@android-build` (`#16`) & `@verifier` (`#17`). |
| 2 | **16 KB Memory Page-Size Support** | https://developer.android.com/guide/practices/page-sizes | Apps targeting API 35+ must support 16 KB memory page sizes on 64-bit devices (`arm64-v8a`, `x86_64`). Starting **February 1, 2027**, updates without 16 KB support cannot be released on Google Play. Checks: ELF `LOAD` alignment ≥ `2**14` (`0x4000`), `GNU_RELRO` segment alignment, `zipalign -c -P 16 -v 4`, and AAB `bundletool dump config` showing `PAGE_ALIGNMENT_16K`. Recommended: AGP ≥ 8.5.1, NDK r28+ (or linker flags on r27). | **VERIFIED (BUILD-TIME); RUNTIME NOT RUN** | `zipalign -c -P 16 4` PASS, ELF **30/30** 64-bit `.so` PASS (`arm64-v8a`: 15/15, `x86_64`: 15/15), AAB `PAGE_ALIGNMENT_16K` (`#16`, `#17`). Emulator/device runtime NOT RUN. |
| 3 | **Closed Testing Gate (Personal Accounts)** | https://support.google.com/googleplay/android-developer/answer/14151465 | Personal Play Console accounts created after **Nov 13, 2023** must run a **closed test** with at least **12 opted-in testers continuously for at least 14 days** before applying for production access (lowered from 20 to 12 in Dec 2024). Internal testing does **not** count. Organization accounts are exempt (but require D-U-N-S verification). | **BLOCKED (Owner Action)** | Owner must confirm whether Play Console account is Personal (created pre/post Nov 13, 2023) or Organization, create app, and run closed testing if required. |
| 4 | **App Account & Data Deletion** | https://support.google.com/googleplay/android-developer/answer/13327111 | If an app enables account creation, developers must provide **(a)** an in-app path to delete the account and associated data, AND **(b)** an accessible public **web link resource** where users can request account/data deletion. Retention for legitimate reasons (security, fraud, regulatory compliance) must be clearly disclosed. All developers must complete the Data deletion questions inside the Data safety form. | **IMPLEMENTED LOCALLY — LIVE URL BLOCKED** | Backend implements `DELETE /api/v1/auth/account`; mobile includes in-app Delete Account; `/apps/web/delete-account.html` prepared. **Blocked** pending live HTTPS hosting of website + backend API and replacing `[OWNER_SUPPORT_EMAIL]`. |
| 5 | **Data Safety Section** | https://support.google.com/googleplay/android-developer/answer/10787469 | Mandatory for closed, open, and production tracks (internal-only track is exempt from displaying the Data safety section). Must accurately disclose all data collected/shared by app **and** third-party SDKs, security practices (encryption in transit), and deletion mechanism. Mismatch between network traffic / permissions and form causes rejection. | **WORKSHEET SYNCED — CONSOLE FORM PENDING** | See `DATA_SAFETY_WORKSHEET.md` (synced with exact 6 merged permissions & 24 backend tables). Complete in Play Console after live HTTPS backend is deployed. |
| 6 | **User-Generated Content (UGC)** | https://support.google.com/googleplay/android-developer/answer/9876937 | Apps hosting UGC (crop listings, RFQs, buyer/farmer messages, uploads) must: (1) require acceptance of Terms/user policy before posting UGC; (2) define and prohibit objectionable content; (3) provide in-app reporting for **both content and users**; (4) provide **in-app blocking** for 1:1 interactions (direct messaging); (5) actively moderate reported content. | **IMPLEMENTED LOCALLY — OPS PROCESS PENDING** | Backend provides `/api/v1/reports`, `/api/v1/blocks`, and `/api/v1/admin/*` moderation queues. Mobile wires Report & Block actions. Owner must confirm **ongoing human moderation SLA** before public release and verify explicit Terms acceptance before UGC creation. |
| 7 | **Play App Signing & Upload Key** | https://support.google.com/googleplay/android-developer/answer/9842756 | New apps are automatically enrolled in Play App Signing (quantum-ready hybrid signing with Google-generated keys; classical key used for Android 16 or lower). Developers hold a separate **upload key** to sign `.aab` uploads. Enable 2-Step Verification on Play Console. Never commit keystores to Git. | **LOCAL TEST KEY ONLY — OWNER KEY PENDING** | Outside-repo local test key (`/home/antigravity/.android/ftw-local-test-upload.keystore`) used strictly for local verification — **NOT** for Play Store upload. Owner must generate and safely back up their real Play upload key outside Git. |
| 8 | **Store Listing & Preview Assets** | https://support.google.com/googleplay/android-developer/answer/9866151 | Title ≤ 30 chars (no emoji/ranking/promo claims); Short description ≤ 80 chars; Full description ≤ 4,000 chars. App icon: 512×512 PNG (sRGB, ≤ 1,024 KB, full square — Play applies rounded mask/shadow; 32-bit RGBA allowed by Play Console spec, opaque RGB also avoids transparent edge artifacts). Feature graphic: 1024×500 (JPEG or 24-bit PNG, **no alpha**). Phone screenshots: 2–8 images, 320–3,840 px per side, long side ≤ 2.3× short side (≥ 4 at 1080 px+ recommended). | **GRAPHICS & COPY VERIFIED — SCREENSHOTS PENDING** | `@web-policy-assets` (`#10`) & `@verifier` (`#13`): Title `15/30`, Short `71/80`, Full `2237/4000`, `icon-512.png` 512×512 RGB, `feature-graphic.png` 1024×500 RGB. **Real phone screenshots PENDING capture from device/emulator.** |
| + | **Technical Quality / Memory Usage (Upcoming)** | https://support.google.com/googleplay/android-developer/answer/17492799 | Flagged by `@android-build` (#8): Play Console technical quality page lists an upcoming memory usage threshold requirement starting **February 15, 2027**. | **NOT RUN (Track Pre-Production)** | Profile memory usage on representative low-end Android hardware before production rollout in Q1 2027. |

### Additional Play Declarations to Complete in Console
- **Content Rating (IARC):** Must honestly declare User-Generated Content and 1:1 messaging/interaction.
- **Target Audience & Content:** **18+ only** (business/agricultural B2B marketplace). Not directed at children; Families policy does not apply. Enable *"Restrict minor access"* in Play Console if offered when selecting 18+ only. Explicitly clarify in store copy/review notes that "Matches" means crop-supply-to-buyer-RFQ matching — **not** dating/matchmaking.
- **Ads Declaration:** **No ads** (verify zero ad SDKs in final dependency inventory).
- **Financial Features Declaration:** **No** loans, banking, wallets, crypto, payment custody, or escrow. Platform only records manual order/settlement statuses agreed off-platform.
- **App Access (Reviewer Credentials):** Login is required for core workflows; owner must provide working restricted reviewer accounts via Play Console **App Access** (see `docs/REVIEWER_INSTRUCTIONS.md`).

---

## 2. India Data Protection Compliance (DPDP Act 2023 & DPDP Rules 2025)

Verified 2026-12-27: India's **Digital Personal Data Protection Act, 2023** is accompanied by the **DPDP Rules, 2025** (notified Nov 14, 2025; PIB PRID 2190655). Rule 4 (Consent Manager registration/obligations) entered into force **Nov 13, 2026**.

| Requirement Area | Current Implementation Status | Gap / Owner Legal Action |
|------------------|-------------------------------|--------------------------|
| **Clear Notice & Purpose Limitation** | Privacy policy draft (`/apps/web/privacy.html`) explains itemized data types, purposes, and retention. | Owner must add legal entity name, address, grievance officer contact, and obtain legal counsel sign-off; add Hindi/Marathi notice translations as pilot expands. |
| **Consent Withdrawal & Erasure** | In-app account deletion (`DELETE /api/v1/auth/account`), web deletion page (`/apps/web/delete-account.html`), FPO pooling requires explicit `consent_given: true`. | Ensure live backend deletion pipeline also handles backups, object storage, and any future email/SMS vendors with documented timelines. |
| **Grievance Redressal** | Placeholder `[OWNER_SUPPORT_EMAIL]` in web policy pages. | Replace placeholder with a real monitored mailbox and grievance contact before launch. |
| **Cross-Border Considerations** | Planned India → UAE pilot involves international buyer visibility of **moderated public listings** only (private farmer contact details isolated). | Legal counsel must verify any cross-border data transfer requirements before live pilot trades. |

---

## 3. Primary-Source Marketplace & Trade Regulatory References (Blueprint Alignment)

Recorded from `FARMER_TO_WORLD_BLUEPRINT.md` and `FARMER_TO_WORLD_MASTER_PROMPT.md` to ensure **zero misleading claims** (no fake government endorsement, no copied branding, no scraped private data, no implied export license):

| Reference | Official URL | How Used / Compliance Boundary |
|-----------|--------------|--------------------------------|
| **NDDB Cooperative Dairying Movement** | https://www.nddb.coop/farmer/dairying/movement | Conceptual inspiration for voluntary aggregation. Farmer-to-World does **not** claim to be a statutory cooperative. |
| **NDDB Anand Pattern** | https://www.nddb.coop/node/11 | Three-tier design inspiration (farmer → FPO/collection hub → exporter/market). No brand imitation. |
| **SFAC FPO Explanation & Directory** | https://sfacindia.com/fpofaq.aspx | FPO model understanding only; no unpermitted scraping or claimed government affiliation. |
| **Alibaba Buyer Workflow & RFQ** | https://buyer.alibaba.com/page/HowItWorks/Page.html ; https://seller.alibaba.com/rfq | Functional workflow benchmark only. No Trade Assurance / escrow equivalent claimed. |
| **IndiaMART Overview & BuyLead vs Enquiry** | https://help.indiamart.com/knowledge-base/about-indiamart/ ; https://help.indiamart.com/knowledge-base/buy-lead-vs-enquiry/ | Distinction between direct listing inquiry and buyer-posted RFQ demand. |
| **APEDA Farmer Connect** | https://farmerconnect.apeda.gov.in/login/EXPIndex | Benchmark and potential future partner pathway; **not** a source of reusable contacts and **no** integration claimed. |
| **APEDA RCMC / Exporter Status / HortiNet** | https://apeda.gov.in/RCMC ; https://apeda.gov.in/exporter-status ; https://apeda.gov.in/hortinet-static | Traceability & eligibility reference only. Platform marks user-uploaded docs as `unverified_user_upload` — **no fake government-verified badges**. |
| **DGFT IEC Manual v4.0** | https://content.dgft.gov.in/Website/IEC_Manual_V4.0.pdf#page=92 | Export eligibility reference only. Platform does not imply every individual farmer can act as exporter of record. |

---

## 4. Prohibited Claims Audit Rule

Every release artifact, store listing, web page, and in-app screen must **never** contain:
- Claims of Google Play approval, review pass, or "production ready" before Play Console approves it.
- Claims of escrow, protected payments, guaranteed pricing, or guaranteed procurement.
- Fake buyers, fake orders, fake testimonials, fabricated ratings, or unverified government badges.
- Any reference to, code from, or credentials from `AGROVERSE-AI-` or `agroverse-mobile-testers`.
- Hardcoded secrets, keystores, passwords, or private/localhost API endpoints in release builds.
