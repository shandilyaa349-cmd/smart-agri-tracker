# Production Readiness Report — Farmer-to-World

**Last Updated:** 2026-12-27  
**App Working Title:** Farmer-to-World (`com.farmertoworld.marketplace` — placeholder)  
**Version:** `0.1.0-alpha.1` (`versionCode: 1`)  
**Overall Production Verdict:** **NO-GO / PRE-ALPHA (NOT READY FOR GOOGLE PLAY PUBLIC RELEASE)**

> This document is intentionally candid. Green local builds and unit tests do **not** mean an app is production-ready, Play-approved, or legally cleared.

---

## 1. Release Stage Readiness Matrix

| Stage | Verdict | Summary |
|-------|---------|---------|
| **1. Local Test APK (`v0.1.0-alpha.2`)** | **VERIFIED (LOCAL)** | `release-pack/v0.1.0-alpha.2/farmer-to-world-v0.1.0-alpha.2-test.apk` (`69,401,822` B, SHA-256 `22ffe6ff...c909`, API 36, 16 KB aligned, **includes `MOB-001`**, `@verifier` `#63` PASS). `EXPO_PUBLIC_API_BASE_URL` unset; device runtime NOT RUN. |
| **2. Verified Signed AAB (`v0.1.0-alpha.2`, Local Test Key)** | **VERIFIED (NOT FOR PLAY)** | `release-pack/v0.1.0-alpha.2/farmer-to-world-v0.1.0-alpha.2-local-test-signed.aab` (`47,686,199` B, SHA-256 `f55eb44a...b9d0`, `PAGE_ALIGNMENT_16K`, **includes `MOB-001`**, `@verifier` `#63` PASS). **Local test key only — NOT for Play Store upload.** |
| **3. Verified Signed AAB (Owner Play Upload Key)** | **BLOCKED** | Owner (**Aman Shandilya**) must generate and store the real Play upload key outside Git. |
| **4. Play Console Internal Testing** | **BLOCKED** | Requires owner Play Console account, real upload key, finalized package name, and live HTTPS API URL. |
| **5. Play Console Closed Testing** | **BLOCKED** | Requires Internal Testing pass, live HTTPS policy/deletion URLs, real phone screenshots, Data Safety form, reviewer accounts, and (for personal accounts created after Nov 13, 2023) **≥ 12 opted-in testers continuously for ≥ 14 days**. |
| **6. Production Access Application** | **BLOCKED** | Cannot be submitted until Closed Testing requirement (if applicable) completes and all critical blockers below are closed. |
| **7. Public Release** | **NO-GO / BLOCKED** | Zero real pilot trades, zero live hosting, zero physical-device QA, zero legal sign-off completed. |

---

## 2. Critical Blockers List

| ID | Blocker | Category | Owner | Required Action to Unblock |
|----|---------|----------|-------|----------------------------|
| **BLK-01** | **No live HTTPS backend or managed PostgreSQL 16 host** | Infrastructure | Owner | Provision cloud hosting (TLS HTTPS domain), managed PostgreSQL 16, run Alembic migrations, configure strong `JWT_SECRET` & strict `CORS_ORIGINS`, set `APP_ENV=production`, verify backup/restore. |
| **BLK-02** | **No live HTTPS hosting for policy & account deletion URLs** | Play Policy | Owner | Deploy `/apps/web/` to GitHub Pages / Cloudflare Pages / Netlify over HTTPS; replace `[OWNER_*]` placeholders; wire `delete-account.html` to a real monitored workflow/API endpoint. |
| **BLK-03** | **No owner Google Play Console account or production Upload Key** | Play Signing | Owner | Create/verify Play Console account (confirm Personal vs Organization), finalize trademark & permanent package name, enable 2FA, generate real Upload Key outside Git. |
| **BLK-04** | **No physical Android device or 16 KB emulator runtime testing** | QA / Compatibility | Owner | Test APK/AAB on real low-end Android hardware + slow/offline network + 16 KB page-size emulator (`arm64-v8a` / `x86_64`) before Feb 1, 2027 enforcement. |
| **BLK-05** | **No real Google Play phone screenshots** | Store Listing | Owner | Capture 2–8 genuine screenshots (≥ 4 at 1080 px+ recommended) from the running app on device/emulator. |
| **BLK-06** | **Google Drive release pack upload blocked** | Release Ops | Owner | `gdrive` plugin is not connected in this VM; upload `/release-pack/v0.1.0-alpha.1/` manually to a **private** Drive folder (ZERO keystores/secrets!). |
| **BLK-07** | **Legal, DPDP Act/Rules & trademark review not completed** | Legal | Owner | Clear brand name ("Farmer-to-World" is a working title), complete Privacy/Terms legal review (India DPDP Act 2023 + DPDP Rules 2025 + UAE trade rules if piloting UAE lane), appoint Grievance Officer contact. |
| **BLK-08** | **Human UGC moderation process & SLA not staffed** | Play UGC Policy | Owner | Establish an active moderation owner reviewing `/api/v1/admin/reports` and actioning abuse/fraud promptly. |
| **BLK-09** | **Hosted PostgreSQL 16 verification & backup/restore drill** | Database QA | Owner / Eng | **Local VM PostgreSQL 16.16 is now PASS (`14/14`, `#37`)**, but hosted staging/production Postgres 16 migrations and live `backup_postgres.sh`/`restore_postgres.sh` drill remain **NOT RUN**. |
| **BLK-10** | **Memory usage profiling (`answer/17492799`)** | Play Quality | Owner / Eng | Profile RAM usage on target Android devices ahead of Feb 15, 2027 Play technical quality deadline. |
| **BLK-11** | **Closed Testing requirement (12 testers / 14 days)** | Play Gate | Owner | If using a personal account created after Nov 13, 2023, recruit 15–20 testers (buffer over 12 minimum) for 14 continuous days before applying for production access. |

---

## 3. Exact Next Actions Required From Owner (Aman Shandilya)

1. **Decide Brand & Permanent Package Name:** Confirm final app name (trademark check) and Android package ID (`com.farmertoworld.marketplace` is currently a placeholder — permanent once uploaded to Play).
2. **Stand Up Hosting & HTTPS Domains:**
   - Deploy `/backend/` + PostgreSQL 16 (`https://api.<domain>`) using `/infra/` templates with strong generated `JWT_SECRET` and backups enabled.
   - Deploy `/apps/web/` (`https://<domain>`) after replacing all `[OWNER_*]` placeholders with real contact details and legal entity info.
3. **Verify Play Console & Generate Real Upload Key:**
   - Confirm Personal (pre/post Nov 13, 2023) vs Organization account status and enable 2FA.
   - Generate your real Play upload key **outside Git** per `ANDROID_BUILD_GUIDE.md` and store offline encrypted backups.
4. **Build Release AAB Pointing to Live HTTPS API:**
   - Build with `EXPO_PUBLIC_API_BASE_URL=https://api.<domain>` signed with your real upload key.
5. **Provision Restricted Reviewer Accounts:**
   - Create strong-password non-admin Farmer, Buyer, and FPO reviewer accounts on the hosted API (synthetic data only) and paste credentials **only inside Play Console → App access**.
6. **Run Physical Device & 16 KB Emulator QA + Capture Screenshots:**
   - Install on real low-end Android hardware, test offline lot draft sync, report/block, and Delete Account. Capture 4+ clean phone screenshots.
7. **Complete Play Console Declarations & Start Internal → Closed Testing:**
   - Upload assets/copy from `/store-assets/`, fill Data Safety from `DATA_SAFETY_WORKSHEET.md`, IARC Content Rating, Target Audience (18+), Ads (No), Financial Features (No escrow/payments).
   - Run Internal Testing → Closed Testing (≥ 12 testers, 14 continuous days if post-Nov 2023 personal account) → Production Access Application → Staged Rollout.
8. **Archive Release Pack Privately:**
   - Follow `docs/DRIVE_RELEASE_PACK_GUIDE.md` (zero secrets/keystores in Drive!).

---

*This report will be synchronized with exact verified test results, hashes, SDK inventories, and `@verifier` audit verdict upon swarm completion.*
