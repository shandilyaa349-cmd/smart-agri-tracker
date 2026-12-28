# Google Play Store Compliance & Release Gate Checklist — Farmer-to-World

**Last Updated:** 2026-12-27  
**App Working Title:** Farmer-to-World (trademark clearance pending)  
**Placeholder Package Name:** `com.farmertoworld.marketplace` (pending owner approval)  
**Target Version:** `0.1.0` (`versionCode: 1`, release candidate `v0.1.0-alpha.1`)  
**Base Git Commit:** `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd`

> **Status Legend:** `[x]` Verified in repo/VM | `[ ]` Pending verification, blocked, or requires owner action.

---

## Release Stage Status Summary

| # | Release Stage | Current Status | Blocking Reason / Notes |
|---|---------------|----------------|-------------------------|
| 1 | **Local Test APK (`v0.1.0-alpha.3`)** | **BUILT (LOCAL — `#82`)** | `release-pack/v0.1.0-alpha.3/farmer-to-world-v0.1.0-alpha.3-test.apk` (`69,439,202` B, API 36, 16 KB aligned, **includes `MOB-001` + Stage 2/3 `#68` screens**). Prior `alpha.1` & `alpha.2` intact. `EXPO_PUBLIC_API_BASE_URL` unset. |
| 2 | **Verified Signed AAB (`v0.1.0-alpha.3`)** | **BUILT (LOCAL TEST KEY ONLY)** — owner Play upload key **BLOCKED** | `release-pack/v0.1.0-alpha.3/farmer-to-world-v0.1.0-alpha.3-local-test-signed.aab` (`47,702,278` B, `bundletool validate` PASS, `PAGE_ALIGNMENT_16K`, Drive-ready pack, `secrets_found=NONE`). **NOT for Play Store upload** — owner must generate real upload key. |
| 3 | **Internal Testing (Play Console)** | **BLOCKED** | Requires owner Play Console account, real upload key, finalized package name, and live HTTPS backend for login flows. |
| 4 | **Closed Testing (Play Console)** | **BLOCKED** | Personal accounts created after Nov 13, 2023 require **≥ 12 opted-in testers continuously for ≥ 14 days** (`answer/14151465`). Internal testing does not count. Organization accounts are exempt. |
| 5 | **Production Access Application** | **BLOCKED** | Depends on Closed Testing completion (post-Nov 2023 personal accounts) + all policy gates. |
| 6 | **Public Release** | **BLOCKED / NOT APPROVED** | Not submitted, not reviewed, not approved. |

---

## 1. Repository, Boundary & Security Gates
- [x] Independent workspace separate from `AGROVERSE-AI-` and `agroverse-mobile-testers`.
- [x] Zero custom keystores committed inside repo (local test keystore lives outside repo at `/home/antigravity/.android/ftw-local-test-upload.keystore`, `chmod 600`; only Expo prebuild default `debug.keystore` exists).
- [x] Release localhost-guard verified (`apps/mobile` rejects empty/HTTP/`localhost`/private LAN IPs in release builds).
- [x] Zero `AGROVERSE` refs, fake buyer data, escrow claims, or unverified government badges in backend/mobile/web/store-assets (`@verifier` `#13`).
- [x] Backend production secret guard rejects weak/default `JWT_SECRET`, `DEBUG=true`, SQLite, and wildcard/HTTP/localhost `CORS_ORIGINS` when `APP_ENV=production` (`#12`, `#13`).
- [x] Backend tenant-isolation security fixes verified (`fpo/router.py`, `quotes/router.py`, `auth/router.py` atomic rotation, `documents/router.py` entity access — `#14`, `#15`).

## 2. Backend & Database Gates
- [x] FastAPI backend (77 routes, 24 tables) passes `pytest -v tests/backend` on **SQLite 3** (`10 passed, 0 failed, 1 warning, exit 0`, `#14`, `#15`).
- [x] Alembic initial migration `345d0301400a` roundtrip verified on **SQLite 3** + PostgreSQL dialect DDL compiled (`24/24` tables, `#12`).
- [ ] **PostgreSQL 16** live integration & concurrency tests (`TEST_DATABASE_URL=postgresql+psycopg://... pytest`) — **NOT RUN** (no Postgres daemon/image in VM).
- [ ] Double-opt-in org member invite flow (currently direct email addition noted as pre-launch limitation in `accounts/router.py`).
- [ ] Multi-replica Redis/gateway rate limiting & S3-compatible binary document uploads — **NOT YET PROVISIONED**.
- [ ] Live HTTPS backend + managed PostgreSQL 16 hosted with TLS certificate, automated backups, and tested restore — **BLOCKED (owner cloud/host setup)**.

## 3. Android Technical & Build Gates
- [x] `compileSdkVersion` = **36**, `targetSdkVersion` = **36** (Android 16 — required since Aug 31, 2026 per `answer/11926878`), `minSdkVersion` = **24** verified via `aapt2 dump badging` & `bundletool dump manifest` (`#16`).
- [x] Minimal declared permissions (`INTERNET`, `ACCESS_NETWORK_STATE`) + 19 invasive permissions explicitly blocked; 6 total merged permissions honestly documented in `DATA_SAFETY_WORKSHEET.md` (transitive `VIBRATE`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`).
- [x] **16 KB memory page-size compatibility (build-time):** `zipalign -c -P 16 -v 4` PASS (60/60 uncompressed `.so`), ELF `PT_LOAD >= 0x4000` & `GNU_RELRO` **30/30 64-bit `.so` PASS** (`arm64-v8a`: 15/15, `x86_64`: 15/15), AAB `PAGE_ALIGNMENT_16K` (`#16`) — ahead of **Feb 1, 2027** enforcement.
- [x] Standalone APK contains embedded Hermes JS bundle (`assets/index.android.bundle`, `1,349,008` bytes, `#16`).
- [x] `bundletool validate` (1.18.3), `apksigner verify --verbose` (v2 scheme), and `jarsigner -verify` PASS (`#16`).
- [x] `SHA256SUMS` recorded (`sha256sum -c`: both OK, `#16`).
- [x] Independent `@verifier` check of APK/AAB artifacts (`sha256sum -c`, `aapt2`, `apksigner`, `zipalign`, ELF 16 KB, `bundletool`, `jarsigner`, `allowBackup=false`, no `usesCleartextTraffic=true`, 19 invasive perms removed via `tools:node="remove"`, `NONE_LEAKED_IN_GIT_STATUS` — `#17`).
- [ ] Independent `@verifier` final docs accuracy audit — **IN PROGRESS**.
- [ ] Physical Android device testing (low-end hardware, slow network, offline draft sync, large 44px+ tap targets) — **NOT RUN / BLOCKED** (no physical device attached).
- [ ] 16 KB Android emulator runtime smoke test — **NOT RUN / BLOCKED** (no emulator running in VM).
- [ ] Memory usage profiling prior to Feb 15, 2027 technical quality deadline (`answer/17492799`) — **NOT RUN**.

## 4. Google Play Policy & Store Listing Gates
- [x] Policy audit completed against 2026 Play policies, India DPDP Act 2023/Rules 2025, and blueprint references (`docs/POLICY_AUDIT.md`).
- [x] Reviewer access template drafted (`docs/REVIEWER_INSTRUCTIONS.md`).
- [x] Skill manifest recorded as reference-only / not installed (`docs/SKILL_MANIFEST.md`).
- [x] Static web compliance pages (`index`, `privacy`, `terms`, `support`, `delete-account`) verified locally via link checks + Playwright Chromium (`1280×900` & `390×844`, `#10`, `#13`).
- [x] Store graphics verified by Python PIL (`icon-512.png` 512×512 RGB no alpha, `feature-graphic.png` 1024×500 RGB no alpha, adaptive icon 56.6% safe zone, `#10`, `#13`).
- [x] Store listing text limits verified (`Farmer-to-World` 15/30, short 71/80, full 2237/4000, `#10`, `#13`).
- [ ] Privacy Policy (`apps/web/privacy.html`), Terms, Support, and **Account Deletion** (`apps/web/delete-account.html`) deployed over public **HTTPS** with `[OWNER_*]` placeholders replaced and legal review completed — **BLOCKED (owner hosting/legal)**.
- [ ] In-app Account Deletion verified end-to-end against **live HTTPS** backend (`DELETE /api/v1/auth/account`).
- [ ] Human UGC moderation owner & SLA confirmed reviewing `/api/v1/admin/reports`.
- [ ] Play Console Data Safety form submitted using `DATA_SAFETY_WORKSHEET.md`.
- [ ] Content Rating (IARC — UGC/messaging: YES), Target Audience (**18+** only), Ads (**No ads**), Financial Features (**No escrow/payments/lending**).
- [ ] Real phone screenshots (2–8 images, ≥ 4 at 1080 px+ recommended) captured from running app — **BLOCKED (pending device/emulator)**.
- [ ] Play Console account created, 2FA enabled, Play App Signing enrolled, owner production **Upload Key** generated and backed up outside Git — **BLOCKED (owner action)**.
- [ ] Google Drive release pack uploaded (private folder, zero secrets) — **BLOCKED (`gdrive` plugin not connected)**.
