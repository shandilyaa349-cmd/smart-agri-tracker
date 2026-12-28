# Build Status — Farmer-to-World

**Last Updated:** 2026-12-27  
**Base Git Commit:** `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd`  
**Overall Milestone State:** **Phase 1 COMPLETE (`#20`) | Phase 2 IMPLEMENTATION & E2E COMPLETE (`#32`, `#33`, `#37`, `#44`) — PENDING FINAL `@verifier` PASS (STAGING/PLAY BLOCKED)**

---

## Phase-by-Phase Checklist

### Phase 1 — Backend Core, Mobile App, Android Local Build & Play Prep (**COMPLETE — `#20`**)
- [x] Independent workspace separate from `AGROVERSE-AI-` / `agroverse-mobile-testers`.
- [x] FastAPI backend (77 routes, 24 tables), Alembic `345d0301400a`, `seed_dev.py`, `/infra/` templates (`pytest` **10/10 PASS on SQLite 3 ONLY**, security fixes `#14` re-verified `#15`).
- [x] Shared `@ftw/ui-tokens` & `@ftw/api-client` (14/14 unit tests PASS) + Expo/RN Android-first mobile app (7/7 unit tests PASS, `tsc --noEmit` exit 0, Hermes bundle export exit 0).
- [x] Android local test APK (`69,395,910` B) & local-test-signed AAB (`47,684,163` B): API 36, 16 KB aligned (30/30 64-bit `.so` PASS, `PAGE_ALIGNMENT_16K`), `bundletool validate` PASS, `SHA256SUMS` OK (`#16`, `#17`).
- [x] Static compliance web site (`/apps/web/`) & exact-dimension Play Store graphics/listing copy (`/store-assets/`, `#10`, `#13`).
- [x] 7 root Play Store deliverables + `README.md` + 4 `/docs/` guides audited with zero defects (`#20`).

### Phase 2 — Live PostgreSQL 16, Full-Stack Next.js Web, E2E QA & Master Prompt Docs (**AWAITING FINAL `@verifier` PASS**)
- [x] Read-only inspection of 5 recommended GitHub skills + optional `web-design-guidelines` recorded in `docs/SKILL_MANIFEST.md` (NOT installed).
- [x] Additive `/packages/api-client/` Phase 2 update (`18/18` unit tests PASS; mobile `tsc` + `7/7` PASS — `@verifier` `#32` PASS).
- [x] All 16 Master Prompt Section 12 `/docs/` authored & synced with Phase 2 evidence (`SCREEN_MATRIX` all 92 IDs, `DATA_MODEL` 37 tables, `API_TEST_REPORT`, `AI_AGENT_TEST_REPORT`, `SECURITY_AUDIT`, `BUG_TRACKER`, `PILOT_OPERATIONS`, etc.).
- [x] `@backend` Phase 2: **LIVE PostgreSQL 16.16**, migration `2f3ef5dba700` (114 routes, 37 app tables / 38 incl. `alembic_version`), Stage 1–3 endpoints + 8 deterministic `/api/v1/ai/*` modules, **`14/14` pytest PASS** incl. multi-threaded anti-oversell & refresh races + `SEC-005..007` fixes (`#33`, `#36`, `@verifier` `#37`), `bench_api.py` p50/p95 benchmarks.
- [x] `@web-app`: Next.js `15.5.31` App Router + React `19.2.3` + TypeScript (`25` routes + preserved `/apps/web/public/policy/*.html` redirects), `EN`/`HI`/`MR`/`AR` (RTL) switcher, `typecheck` exit 0, `next build` exit 0, **32/32 paths HTTP 200** (`#35`, `#41`, `#43`).
- [x] `@qa-e2e`: Live Playwright E2E (`tests/e2e/run_e2e.py`, Chromium `1.65.2`, Run ID `418988`, exit `0`) — **8/8 journeys PASS**, 14/14 mobile `390px`/`360px` overflow & clipping checks PASS, 4 real defects caught & fixed (`E2E-001..004`), **11 real screenshots** saved in `/docs/qa-screenshots/` (`#44`).
- [x] Final `@verifier` Phase 2 E2E & docs accuracy audit — **PASS (`#47`, `#54`)**.

### Stage 3 — Real Protocols, Security Hardening, `v0.1.0-alpha.2` & UI Expansion (**COMPLETE LOCALLY — `#72`, `#73`**)
- [x] **`v0.1.0-alpha.2` Android Pack (`#57`, `#62`, `@verifier` `#63`):** Rebuilt BOTH APK (`69,401,822` B) & signed AAB (`47,686,199` B, local test key ONLY) containing `MOB-001` (all 9 markers verified in `1,354,920` B Hermes bundle); created `scripts/android/run-device-smoke.sh`. Prior `alpha.1` preserved intact. *(Note: `alpha.2` predates `@mobile` `#68` Stage 2/3 screens.)*
- [x] **`@backend` Stage 3 (`#67`, `@verifier` `#69`):** **127 routes**, **39 app tables** (`40` incl. `alembic_version`), migration `9cab53362cfd`, real SMTP wire-protocol adapter, private local/S3 binary uploads (`10 MB`, magic-byte, `nosniff`), hybrid Redis rate limiter (mocked only — no `redis-server` in VM), double-opt-in `org_invites`, pure stdlib RFC 6238 TOTP MFA, `saved_searches`, `/api/v1/integration-status`, `docker-compose.yml` `--profile full` (`redis`, `mailpit`, `minio`). **`18/18` pytest PASS on LIVE PG16.16** (`44.72s` `@verifier`).
- [x] **`@mobile` Stage 2/3 (`#68`, `@verifier` `#69`):** `api-client` **21/21 pass**, `mobile` **9/9 pass**, `typecheck` exit 0, unchanged **2 requested / 19 blocked** permissions. Added `EN`/`HI`/`MR`/`AR` i18n, Forgot/Reset Password, Trade Tools (Landed-Cost, Compliance, text-only Assisted Crop Draft), Notifications/Disputes, FPO Collections/Grading summary.
- [x] **`@web-app` Stage 3 (`#70`, `@verifier` `#72`):** **27 App Router routes** (+`/categories`, +`/suppliers/[id]`), Document Vault multipart upload/download, Org Invites, TOTP MFA UI, Saved Searches, `/farmer` Edit Lot/Assisted Draft/Collections, expanded `/partners` & `/admin`, expanded `EN`/`HI`/`MR`/`AR` i18n. `typecheck` + `next build` exit 0, `14/14` routes HTTP 200.
- [x] **`@qa-e2e` Stage 3 (`#73`, `@verifier` `#75`):** `tests/e2e/run_e2e.py` (Run ID `446470`, exit `0`, Chromium `1.65.2`) — **9/9 journeys PASS** (incl. `stage3_features_journey` covering uploads, invites, full TOTP MFA cycle, saved searches, integration status, Arabic RTL), **14 real PNG screenshots** in `/docs/qa-screenshots/`.
- [x] **Visual polish (`#80`, `@verifier` `#81`):** `UI-002` literal backticks fixed across `trade`/`fpo`/`admin`; `.btn-hero-outline` high-contrast hero CTA; `typecheck` & `next build` exit 0.
- [x] **`v0.1.0-alpha.3` Drive-Ready Android Pack (`#82`):** Rebuilt BOTH APK (`69,439,202` B) & signed AAB (`47,702,278` B, local test key ONLY) containing **16/16** `MOB-001` + `#68` Stage 2/3 markers inside `1,392,300` B Hermes bundles, **30/30** 64-bit `.so` 16 KB ELF PASS, `PAGE_ALIGNMENT_16K`, bundled `store-assets/`, `policies/`, `docs/`, `logs/`, `secrets_found=NONE`. Prior `alpha.1` & `alpha.2` preserved intact.

### Persistent External / Owner Blockers
1. Live HTTPS hosting for backend + managed PostgreSQL 16.
2. Live HTTPS hosting for policy & account deletion URLs (plus replacing `[OWNER_*]` placeholders and legal/DPDP review).
3. Owner Google Play Console account (Personal vs Organization), permanent package name confirmation, trademark clearance, and real Play Upload Key outside Git.
4. Physical Android device & 16 KB emulator runtime tests + memory profiling (`answer/17492799`).
5. Real Google Play phone screenshots captured from device/emulator.
6. Closed testing gate (≥ 12 testers continuously for ≥ 14 days if post-Nov 13, 2023 personal account).
7. Google Drive release-pack upload (`gdrive` plugin not connected).
8. Distributed rate limiting (Redis/gateway), real SMTP, S3 private binary doc uploads + AV scanning, double-opt-in org invites, admin MFA.
