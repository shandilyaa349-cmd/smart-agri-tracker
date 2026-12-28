# Google Play Console Setup Guide — Farmer-to-World

**Last Updated:** 2026-12-27  
**Working Title:** Farmer-to-World (trademark clearance pending)  
**Placeholder Package Name:** `com.farmertoworld.marketplace` (pending owner approval — **permanent once uploaded to Play!**)  
**Current Play Console Status:** **NOT CREATED / PENDING OWNER ACTION**

> [!IMPORTANT]
> Only the Google Play account owner (**Aman Shandilya**) can create/verify the developer account, accept legal agreements, upload the real release `.aab` signed with the owner's Play upload key, configure reviewer credentials, and publish to any track.

---

## Stage Overview & Release Gate Status

| Stage | Status | Notes |
|-------|--------|-------|
| 1. Local Test APK | **VERIFIED (LOCAL)** | Standalone JS-bundled APK (`69,395,910` bytes, API 36, 16 KB aligned, `@verifier` `#17` PASS). |
| 2. Verified Signed AAB | **VERIFIED (LOCAL TEST KEY ONLY)** | `47,684,163` bytes, `bundletool validate` PASS (`#16`, `#17`). Local test upload key is **NOT** for Play Store upload; owner must generate their real upload key. |
| 3. Internal Testing Track | **NOT STARTED (Blocked)** | Requires owner Play Console account + real upload key + hosted HTTPS API for login flows. |
| 4. Closed Testing Track | **NOT STARTED (Blocked)** | Personal accounts created after Nov 13, 2023 require **≥ 12 opted-in testers continuously for ≥ 14 days** (`answer/14151465`). Internal testing does NOT count. Organization accounts are exempt. |
| 5. Production Access Application | **NOT STARTED (Blocked)** | Available only after Closed Testing requirement is satisfied (for post-Nov 2023 personal accounts) and all policy declarations pass. |
| 6. Public Release (Staged Rollout) | **NOT STARTED (Blocked)** | Not approved, not published. |

---

## Step 1: Developer Account & Package Name Approval

1. Confirm your Google Play Console account type:
   - **Personal account** (created after Nov 13, 2023): Requires US$25 one-time fee, identity verification, non-rooted Android 10+ device verification, **AND** the mandatory **12 testers / 14 continuous days** closed test before applying for production access ([`answer/14151465`](https://support.google.com/googleplay/android-developer/answer/14151465)).
   - **Organization account**: Exempt from the 12-tester closed test rule, but requires D-U-N-S verification and legal entity documentation.
2. Enable **2-Step Verification (2FA)** on the Google Account and all Play Console admins.
3. **Final decision on App Name & Package Name BEFORE first upload:**
   - App Name (working title): `Farmer-to-World` (confirm trademark availability before launch).
   - Android Application ID / Package Name: `com.farmertoworld.marketplace` (placeholder — once the first AAB is uploaded to Google Play, the package name **cannot** be changed).

---

## Step 2: Create the App & Configure Play App Signing

1. Play Console → **Create app**:
   - App name: `Farmer-to-World` (or finalized trademarked name, ≤ 30 chars)
   - Default language: `English (India)` or `English (United States)` (add Hindi/Marathi later once translated)
   - App or game: **App**
   - Free or paid: **Free**
   - Confirm Developer Program Policies & US export laws.
2. **Play App Signing** ([`answer/9842756`](https://support.google.com/googleplay/android-developer/answer/9842756)):
   - New apps are automatically enrolled in **Play App Signing** (quantum-ready hybrid signing with Google-generated keys; separate classical key for Android 16 or lower).
   - Google holds the **App Signing Key** in Google KMS; **you** hold the **Upload Key** to sign `.aab` uploads.
   - Generate your **own** production Upload Key **outside Git** (see `ANDROID_BUILD_GUIDE.md` — never reuse the VM's local test key!).
   - Back up the production upload keystore and passwords in an encrypted password manager + offline encrypted backup. If lost/compromised, request an **upload key reset** in Play Console using the exported PEM cert.

---

## Step 3: Upload Store Listing & Graphics

Reference copy and assets are prepared under `/store-assets/` (see `store-assets/store-listing.md`):
- **App Name** (≤ 30 chars, no emoji, no ranking/promo claims).
- **Short Description** (≤ 80 chars).
- **Full Description** (≤ 4,000 chars — honest facilitator model, zero escrow/payment/government badge claims).
- **App Icon**: `store-assets/icon-512.png` (512×512 PNG, sRGB, ≤ 1,024 KB, full square — Play applies rounded mask/shadow).
- **Feature Graphic**: `store-assets/feature-graphic.png` (1024×500 PNG, 24-bit no alpha).
- **Phone Screenshots**: **PENDING REAL DEVICE CAPTURE** — Play requires **2 to 8** phone screenshots (320–3,840 px per side, long side ≤ 2.3× short side; ≥ 4 at 1080 px+ recommended for discovery eligibility). Capture genuine screens from a functioning build on a physical device or emulator.
- **Category**: Business (confirm best fit in Console; contact email, HTTPS website, optional phone — replace `[OWNER_*]` placeholders first!).

---

## Step 4: Host & Link Required Public HTTPS Policy URLs

Deploy `/apps/web/` to free HTTPS hosting (GitHub Pages, Cloudflare Pages, or Netlify) and replace all `[OWNER_*]` placeholders before entering URLs in Play Console:

| Play Console Field | Required Live URL | Local Source File | Current Status |
|--------------------|-------------------|-------------------|----------------|
| Privacy Policy URL | `https://[OWNER_DOMAIN]/privacy.html` | `apps/web/privacy.html` | **BLOCKED (Not hosted yet)** |
| Account Deletion Web URL (inside Data safety form) | `https://[OWNER_DOMAIN]/delete-account.html` | `apps/web/delete-account.html` | **BLOCKED (Not hosted yet)** |
| Website / Support URL | `https://[OWNER_DOMAIN]/support.html` | `apps/web/support.html` | **BLOCKED (Not hosted yet)** |
| Terms of Service URL | `https://[OWNER_DOMAIN]/terms.html` | `apps/web/terms.html` | **BLOCKED (Not hosted yet)** |

---

## Step 5: App Content & Policy Declarations

Complete every form under **Policy and programs → App content**:

1. **Privacy Policy**: Enter the live HTTPS `privacy.html` URL.
2. **App Access (Reviewer Credentials)**:
   - Select *"All or some functionality is restricted"*.
   - Enter working **restricted non-admin reviewer credentials** (Farmer, Buyer, FPO Manager) backed by the live HTTPS API with synthetic fixture data. Use the template in `docs/REVIEWER_INSTRUCTIONS.md`. Never store live passwords in Git.
3. **Ads**: Select **No, my app does not contain ads**.
4. **Content Rating (IARC)**:
   - Answer honestly: **YES** to user-generated content / users interacting/exchanging content (listings, RFQs, 1:1 messaging). **NO** to violence, gambling, adult content, alcohol/drugs, location sharing.
5. **Target Audience & Content**:
   - Select **18 and over** only (B2B agricultural marketplace).
   - Enable *"Restrict minor access"* if shown in Play Console so Google accounts determined to be minors cannot download the app.
   - Families policy: **Does not apply**.
6. **News Apps**: **No**.
7. **COVID-19 / Health Apps / Government Apps**: **No** to all. (Do **not** claim government affiliation with APEDA or SFAC!)
8. **Financial Features Declaration**:
   - Declare **no** personal loans, banking, wallets, crypto, payment processing, or escrow. Order/settlement statuses are manual trade records only.
9. **Data Safety Form** ([`answer/10787469`](https://support.google.com/googleplay/android-developer/answer/10787469)):
   - Copy verified answers from `DATA_SAFETY_WORKSHEET.md`.
   - Confirm **Data encryption in transit = YES** (only once backend is served strictly over HTTPS/TLS in production!).
   - Confirm **In-app account deletion = YES** AND provide the live `delete-account.html` URL ([`answer/13327111`](https://support.google.com/googleplay/android-developer/answer/13327111)).
10. **UGC Safety Compliance Check** ([`answer/9876937`](https://support.google.com/googleplay/android-developer/answer/9876937)):
    - Confirm Terms acceptance prior to UGC creation, in-app **Report** (content & users), in-app **Block** (1:1 messages), and an active human moderation workflow checking `/api/v1/admin/reports`.
11. **EU DSA Trader Status (if distributing in EEA)**: Complete honestly based on legal status of the developer/entity.

---

## Step 6: Track Progression (Internal → Closed → Production → Staged Rollout)

### A. Internal Testing Track (First Upload)
1. Build a release `.aab` with `EXPO_PUBLIC_API_BASE_URL=https://api.<owner-domain>` signed with your **owner Play upload key**.
2. Verify `targetSdkVersion` = **36**, 16 KB page-size alignment, and `bundletool validate`.
3. Play Console → **Test and release → Testing → Internal testing → Create new release**.
4. Upload `.aab`, paste the ≤ 500-char Play Console "What's new" text from `RELEASE_NOTES.md`, add internal testers (up to 100 email addresses), roll out.
5. Install on physical Android devices via Play Store opt-in link and test every core flow (auth, crop lot + offline draft sync, RFQ, matching, quotes, messaging, report/block, account deletion).

### B. Closed Testing Track
1. Play Console → **Testing → Closed testing → Create track / release**.
2. Promote the verified `.aab` (or upload a newer `versionCode`).
3. Note: Data Safety form and full App Content review apply to Closed Testing.
4. For **personal accounts created after Nov 13, 2023**: invite **at least 15–20 trusted testers** (buffer above the **12 minimum**) and keep **≥ 12 opted in continuously for at least 14 consecutive days**. Have testers actively open the app, submit feedback, and report bugs — document feedback and fixes!

### C. Production Access Application (Post-Nov 2023 Personal Accounts)
1. Once the 14-day / 12-tester counter completes, click **Apply for production** on the Play Console Dashboard.
2. Answer Google's questions honestly (how testers were recruited, feedback collected, changes made, readiness criteria). Review typically takes up to ~7 days.

### D. Public Release & Staged Rollout
1. First production release rolls out to 100% by default on new apps; subsequent updates should use **staged rollout** (e.g., **5% → 20% → 50% → 100%**) while monitoring Android Vitals (crash rate, ANR rate, 16 KB / memory warnings).
2. Keep an eye on Play Console Policy Status for upcoming deadlines:
   - **Feb 1, 2027**: 16 KB page-size enforcement for app updates.
   - **Feb 15, 2027**: Technical quality memory usage threshold (`answer/17492799`).
