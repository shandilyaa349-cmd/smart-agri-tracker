# Release Test Report — Farmer-to-World (`v0.1.0-alpha.1`)

**Last Updated:** 2026-12-27  
**Repository:** `/home/antigravity/shandilyaa349-cmd/smart-agri-tracker`  
**Base Git Commit:** `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd` *(working tree contains uncommitted milestone files until owner reviews/commits)*  
**Overall Verdict:** **LOCAL BUILD & CHECKS PASSED (SQLite ONLY, LOCAL TEST KEY ONLY) — NOT READY FOR GOOGLE PLAY PRODUCTION**

> **Strict Evidence Policy:** Every row below records **exact executed commands, exit codes, timestamps, git commit SHA, and passed/failed/skipped counts** directly from actual outputs (`#10`, `#11`, `#12`, `#13`, `#14`, `#15`, `#16`). Unexecuted checks are marked **NOT RUN** or **BLOCKED** — never fabricated.

---

## Environment Classification Legend

- **LOCAL / FIXTURE:** Executed inside this remote dev VM against synthetic fixture data.
- **SQLITE vs POSTGRES:** Explicitly labeled — SQLite tests are **NOT** proof of PostgreSQL concurrency/locking/full-text behavior!
- **BUILD:** Compilation, bundling, static analysis, `aapt2`, `bundletool`, 16 KB ELF alignment, signatures.
- **EMULATOR:** Runtime execution on an Android emulator (distinguished from physical device).
- **PHYSICAL DEVICE:** Runtime execution on real Android hardware (low-end device, real cellular/slow network).
- **STAGING:** Live HTTPS backend + managed PostgreSQL 16 staging deployment.
- **LIVE / PLAY:** Google Play Console tracks and production rollout.

---

## Test Execution Matrix (Consolidated)

| Component / Gate | Evidence Type | Command Executed | Exit Code | Passed / Failed / Skipped | Status | Source / Date |
|------------------|---------------|------------------|-----------|---------------------------|--------|---------------|
| Backend `pytest` suite (initial) | LOCAL / FIXTURE / **SQLITE 3 ONLY** | `pytest -v tests/backend` | `0` | 10 passed, 0 failed (1 warning, 25.64s) | **PASS (SQLite ONLY)** | `#12`, `#13` (2026-12-27) |
| Backend `pytest` suite (post-security-fix re-verify) | LOCAL / FIXTURE / **SQLITE 3 ONLY** | `./backend/.venv/bin/pytest -v tests/backend` | `0` | **10 passed, 0 failed** (1 starlette/anyio DeprecationWarning, 23.54s in `@verifier` re-run) | **PASS (SQLite ONLY)** | `#14`, `#15` (2026-12-27) |
| Backend Alembic roundtrip | LOCAL / **SQLITE 3 ONLY** | `upgrade head -> downgrade base -> upgrade head` (`345d0301400a`) | `0` | 24 tables, CheckConstraints/FKs/Indexes | **PASS (SQLite ONLY)** | `#12` (2026-12-27) |
| Backend Postgres DDL compile | STATIC / DIALECT | SQLAlchemy `CreateTable` DDL compile (`postgresql` dialect) | `0` | 24/24 tables compiled | **PASS (DDL only)** | `#12` (2026-12-27) |
| Backend `seed_dev.py` & prod guard | LOCAL / FIXTURE / **SQLITE 3** | `scripts/seed_dev.py` + `APP_ENV=production` refusal test | `0` | Idempotent synthetic seed; refused prod | **PASS (SQLite ONLY)** | `#12` (2026-12-27) |
| Infra script & compose validation | STATIC | `bash -n infra/scripts/*.sh` + YAML parse `infra/docker-compose.yml` | `0` | `['postgres', 'backend']` | **PASS (Static)** | `#12` (2026-12-27) |
| PostgreSQL 16 live integration & concurrency | INTEGRATION (**POSTGRES**) | `TEST_DATABASE_URL=postgresql+psycopg://... pytest` | — | — | **NOT RUN (no Postgres daemon/image in VM)** | `#12`, `#15` |
| `@ftw/ui-tokens` build | BUILD / LOCAL | `npm run --prefix packages/ui-tokens build` | `0` | Build clean | **PASS** | `#11` (2026-12-27) |
| `@ftw/api-client` build & tests | LOCAL / FIXTURE | `npm run --prefix packages/api-client build && npm test --prefix packages/api-client` | `0` | **14 passed, 0 failed** | **PASS** | `#11`, `#13` (2026-12-27) |
| Mobile `tsc --noEmit` | BUILD / LOCAL | `npm run --prefix apps/mobile typecheck` | `0` | 0 TS errors | **PASS** | `#11`, `#13` (2026-12-27) |
| Mobile unit tests | LOCAL / FIXTURE | `npm test --prefix apps/mobile` | `0` | **7 passed, 0 failed** | **PASS** | `#11`, `#13` (2026-12-27) |
| Mobile `expo config --json` | BUILD / LOCAL | `npm run --prefix apps/mobile config:json` | `0` | Valid config (API 36, 2 declared perms, 19 blocked) | **PASS** | `#11`, `#13` (2026-12-27) |
| Mobile JS bundle export (Hermes) | BUILD / LOCAL | `npx --prefix apps/mobile expo export --platform android` | `0` | 621 modules → Hermes `.hbc` 1.7 MB | **PASS** | `#11` (2026-12-27) |
| Web compliance HTML/link/hygiene + Playwright | LOCAL (Chromium 1280×900 & 390×844) | Link/semantic/hygiene + Playwright checks (`#10`, `#13`) | `0` | 5/5 pages, 0 JS `pageerror`s, no overflow (CSS tweak to `.site-footer code` not re-screenshotted) | **PASS** | `#10`, `#13` (2026-12-27) |
| Store assets PIL dimension/mode checks | LOCAL | `store-assets/render_assets.py` + PIL check (`#10`, `#13`) | `0` | 6/6 PNGs exact dimensions/modes/safe-zone | **PASS** | `#10`, `#13` (2026-12-27) |
| Store listing char-count checks | LOCAL | Title `15/30`, Short `71/80`, Full `2237/4000` (`#10`, `#13`) | `0` | All within Play Console limits | **PASS** | `#10`, `#13` (2026-12-27) |
| Android Test APK build (standalone release) | BUILD | `scripts/android/build-local-android.sh` (`assembleRelease`) | `0` | Embedded Hermes JS bundle `1,349,008` bytes | **PASS (LOCAL TEST KEY)** | `#16` (2026-12-27) |
| Android Signed AAB build (local test key) | BUILD (**LOCAL TEST KEY**) | `scripts/android/build-local-android.sh` (`bundleRelease`) | `0` | Signed with outside-repo local test key | **PASS (LOCAL TEST KEY — NOT FOR PLAY)** | `#16` (2026-12-27) |
| `aapt2 dump badging` & `bundletool dump manifest` | BUILD | `aapt2 dump badging` / `bundletool dump manifest` | `0` | `minSdk=24`, `targetSdk=36`, 6 merged perms, 4 ABIs | **PASS** | `#16` (2026-12-27) |
| 16 KB page-size check (`zipalign` + ELF) | BUILD | `scripts/android/verify-apk-16kb.sh` & `verify-aab.sh` | `0` | `zipalign -c -P 16 -v 4` PASS (60/60 `.so`); ELF `PT_LOAD >= 0x4000` & `GNU_RELRO` **30/30 64-bit `.so` PASS** (`arm64-v8a`: 15/15, `x86_64`: 15/15); AAB `PAGE_ALIGNMENT_16K` | **PASS (Static/Build)** | `#16` (2026-12-27) |
| `bundletool validate` & signature verify | BUILD | `bundletool validate` (1.18.3), `apksigner verify --verbose`, `jarsigner -verify` | `0` | APK v2 scheme true; AAB valid & verified | **PASS** | `#16` (2026-12-27) |
| `SHA256SUMS` check | BUILD | `sha256sum -c` | `0` | Both APK & AAB hashes OK | **PASS** | `#16` (2026-12-27) |
| CI workflow & helper scripts syntax | STATIC | Ruby YAML parse `.github/workflows/android-ci.yml`, `bash -n scripts/android/*.sh` | `0` | All scripts valid | **PASS (Static)** | `#9`, `#16` |
| Independent `@verifier` Android artifact & hygiene audit | AUDIT | `sha256sum -c`, `aapt2`, `apksigner`, `zipalign`, ELF 16 KB, `bundletool`, `jarsigner`, git leak scan (`#17`) | `0` | APK/AAB PASS, 30/30 64-bit `.so` PASS, `allowBackup=false`, no `usesCleartextTraffic=true`, `tools:node="remove"` (19 perms), `NONE_LEAKED_IN_GIT_STATUS` | **PASS** | `#17` (2026-12-27) |
| Independent `@verifier` final docs accuracy audit | AUDIT | Cross-check 7 root deliverables against verified evidence | — | — | **PENDING (`@verifier` final pass)** | — |
| 16 KB Android Emulator runtime test | EMULATOR | — | — | — | **NOT RUN (no emulator)** | — |
| Physical Android Device test (offline/slow net) | PHYSICAL DEVICE | — | — | — | **NOT RUN (no hardware)** | — |
| Memory usage profiling (`answer/17492799`) | PHYSICAL DEVICE / EMULATOR | — | — | — | **NOT RUN** | — |
| Real Play Store Phone Screenshots | EMULATOR / PHYSICAL DEVICE | — | — | — | **NOT RUN / BLOCKED** | — |
| Live HTTPS Backend + Postgres 16 Hosting | STAGING / LIVE | — | — | — | **BLOCKED (owner setup)** | — |
| Live HTTPS Policy Website + Delete URL | STAGING / LIVE | — | — | — | **BLOCKED (owner hosting)** | — |
| Google Drive Release Pack Upload | EXTERNAL | — | — | — | **BLOCKED (`gdrive` unconnected)** | — |
| Play Console Internal / Closed / Production | LIVE / PLAY | — | — | — | **BLOCKED (owner account/key)** | — |

---

## Release Artifacts Inventory (`release-pack/v0.1.0-alpha.1/`, Base Commit `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd`)

| Artifact | Path | Bytes | SHA-256 | Notes |
|----------|------|-------|---------|-------|
| **Standalone Test APK** | `release-pack/v0.1.0-alpha.1/farmer-to-world-release-test.apk` | `69,395,910` | `ed7f0c4b6c123c3c84ba98c9caba82a0ed237af8711b053f5a9146b8829e7bc8` | No Metro required (`assets/index.android.bundle` = `1,349,008` bytes Hermes bytecode). Excluded from Git via `release-pack/.gitignore`. |
| **Signed AAB (LOCAL TEST KEY)** | `release-pack/v0.1.0-alpha.1/farmer-to-world-release-local-test-signed.aab` | `47,684,163` | `63f2ae0df92be0d496d0a2372f5e04f20eff7f97dde143edaad5c2fff895f3e2` | **LOCAL TEST KEY ONLY — NOT FOR PLAY STORE UPLOAD.** Excluded from Git via `release-pack/.gitignore`. |
| **Tracked Metadata & Logs** | `release-pack/v0.1.0-alpha.1/{manifest.json,SHA256SUMS,logs/*}` | — | — | Tracked in repo. |

**Local Test Signing Certificate (Outside Repo: `/home/antigravity/.android/ftw-local-test-upload.keystore`, `chmod 600`):**
- **DN:** `CN=Farmer-to-World LOCAL TEST ONLY, OU=Local Dev Build, O=NOT FOR PLAY STORE, L=Local, ST=NA, C=IN`
- **SHA-256:** `EB:79:C4:DF:98:13:6D:1E:FA:5A:6E:A5:33:EB:20:3E:E7:96:3B:0F:65:DA:92:76:74:47:6A:F1:8E:15:7A:3B`
- **SHA-1:** `D0:E7:58:80:62:DB:B4:46:A5:E1:D1:21:3B:8D:DE:8C:5A:4F:6B:A9`
- **Repo Keystore Note:** Zero custom keystores exist inside the repo (only Expo prebuild default `apps/mobile/android/app/debug.keystore`).
- **Build Env Note:** `EXPO_PUBLIC_API_BASE_URL` was unset at build time — app honestly shows the API Configuration Notice instead of connecting to `localhost`.
- **Build Retry Note (`#16`):** First Gradle run failed on foojay plugin (pre-mirror HTTP 429 from `repo.maven.apache.org`), second timed out at 10m during native C++ compile (cached), third completed cleanly with exit 0 in ~2.5m via Google's official Maven Central mirror configured outside the repo.

---

## Verified Defects & Remediations Log (`@verifier` `#13` → `#14` → `#15`)

1. **HIGH — Cross-tenant IDOR in FPO pooling (`backend/app/fpo/router.py`, `add_contribution`):** Fixed by requiring caller membership (`farmer`/`fpo_manager`/`exporter`) in `lot.organization_id` when different from `pool.organization_id`, plus negative `403` test (`#14`, re-verified `#15`).
2. **MEDIUM — Unvalidated `lot_id`/`pooled_lot_id` in quotes (`backend/app/quotes/router.py`, `create_quote`):** Fixed with existence (`404`) + `seller_organization_id` ownership (`403`) checks and negative test (`#14`, re-verified `#15`).
3. **MEDIUM — Non-atomic refresh token rotation (`backend/app/auth/router.py`, `refresh_tokens`):** Fixed with conditional `UPDATE ... WHERE id=:id AND revoked IS FALSE` checking `rowcount == 1`, triggering family revocation on race/reuse (`#14`, re-verified `#15`).
4. **MEDIUM — Cross-tenant doc attachment (`backend/app/documents/router.py`, `register_document_metadata`):** Fixed with target entity existence (`404`) + ownership/participation (`403`) check and negative test (`#14`, re-verified `#15`).
5. **LOW/INFO — Direct email org member addition (`backend/app/accounts/router.py`, `add_org_member`):** Documented as pre-launch limitation (double-opt-in invite token flow deferred) and neutral missing-user error (`#14`, re-verified `#15`).
6. **Build Script Bug (`scripts/android/verify-aab.sh`):** Heredoc/stdin manifest parse bug caught & fixed by `@android-build`, re-verified exit 0 (`#16`).
7. **Web Mobile Layout (`apps/web/`):** Mobile table grid overflow caught & fixed (`scrollWidth=390px <= 390px` on all 5 pages); `.site-footer code` contrast CSS tweak noted as not re-screenshotted (`#10`).

---

## Phase 2 Full-Stack Expansion & Live E2E Verification (`#31`–`#45`, 2026-12-27)

| Component / Gate | Evidence Type | Command / Details | Exit Code | Result | Status | Source |
|------------------|---------------|-------------------|-----------|--------|--------|--------|
| Live **PostgreSQL 16.16** migration roundtrip | INTEGRATION (**PG16**) | `345d0301400a -> 2f3ef5dba700 -> 345d0301400a -> head -> base -> head` (37 app tables / 38 incl. `alembic_version`, 114 routes) | `0` | Clean transactional DDL | **PASS (LIVE PG16)** | `#33` |
| Backend `pytest` on **LIVE PostgreSQL 16.16** | INTEGRATION (**PG16**) | `TEST_DATABASE_URL="$TEST_DATABASE_URL" ./.venv/bin/pytest -v ../tests/backend` | `0` | **14 passed, 0 failed** (1 warning, `33.86s` in `@verifier` re-run; incl. 5-thread anti-oversell & refresh races + `SEC-005..007`) | **PASS (LIVE PG16)** | `#33`, `#36`, `#37` |
| API HTTP Latency Benchmark | LOCAL / **LIVE PG16** | `tests/perf/bench_api.py` (`n=100`, `concurrency=10`, keep-alive) | `0` | `/health` p50 `11.16ms` / p95 `26.42ms`; `/listings` p50 `93.08ms` / p95 `135.68ms`; `/rfqs` p50 `92.38ms` / p95 `143.19ms`; `/ai/landed-cost` p50 `16.99ms` / p95 `35.42ms` (0 errors) | **PASS (LOCAL PG16)** | `#33` |
| `@ftw/api-client` Phase 2 additive tests | LOCAL / FIXTURE | `npm run --prefix packages/api-client build && npm test --prefix packages/api-client` | `0` | **18 passed, 0 failed** (4 suites) | **PASS** | `#31`, `#32` |
| Next.js `15.5.31` Web build & typecheck | BUILD / LOCAL | `npm run typecheck && npm run build` (`25` App Router routes + preserved `/policy/*.html` redirects) | `0` | **32/32 paths HTTP 200**; zero AGROVERSE/secrets | **PASS** | `#35`, `#37`, `#41`, `#43` |
| Live Playwright E2E + Visual QA (Chromium) | **E2E (PG16 + FastAPI + `next start`)** | `tests/e2e/run_e2e.py` (Run ID `418988`, `chromium-1255`, `1280×900`, `390×844`, `360×800`, Arabic RTL) | `0` | **8 passed, 0 failed**; 14/14 overflow/clipping PASS; 0 `pageerror`/`console.error`; **11 valid PNG screenshots** (`docs/qa-screenshots/`); Firefox/WebKit NOT RUN | **PASS (Chromium)** | `#44`, `#45` |
| Mobile & `@ftw/api-client` schema alignment patch (`MOB-001`) | LOCAL / FIXTURE | `npm run build && npm test` (`packages/api-client`), `npm run typecheck && npm test` (`apps/mobile`) | `0` | `api-client` **19/19 pass** (4 suites); `mobile` **7/7 pass** (2 suites); `CLEAN_MOBILE_CONTRACT` | **PASS (`#52`, `#54`)** | `#52`, `#54` |
| **`v0.1.0-alpha.2` APK & AAB rebuild** (includes `MOB-001`, local test key) | BUILD (**LOCAL TEST KEY**) | `scripts/android/build-local-android.sh --mode apk\|aab --skip-prebuild --release-dir release-pack/v0.1.0-alpha.2` | `0` | APK `69,401,822` B (`22ffe6ff...c909`), AAB `47,686,199` B (`f55eb44a...b9d0`); `bundletool validate`, `PAGE_ALIGNMENT_16K`, `zipalign -c -P 16 4`, ELF **30/30** 64-bit `.so`, `apksigner`/`jarsigner` PASS; **all 9 `MOB-001` markers** confirmed inside `1,354,920` B Hermes bundle (both APK & AAB); `alpha.1` preserved intact | **PASS (`#57`, `#62`, `#63`)** | `#57`, `#62`, `#63` |
| `scripts/android/run-device-smoke.sh` | STATIC | `bash -n` & `--help` | `0` | Ready for real-device / 16 KB emulator QA (`adb devices`, `getconf PAGE_SIZE`, `am start -W`, `dumpsys meminfo`, `logcat`) | **PASS (Static — no device attached)** | `#62`, `#63` |

*See `docs/API_TEST_REPORT.md`, `docs/AI_AGENT_TEST_REPORT.md`, `docs/SCREEN_MATRIX.md` (92 IDs), `docs/SECURITY_AUDIT.md`, and `docs/BUG_TRACKER.md` for full Phase 2 logs (incl. `E2E-001`–`E2E-004` and `MOB-001`).*

---

## Stage 3 Infrastructure, Security & UI Expansion (`#67`–`#70`, 2026-12-28)

| Component / Gate | Evidence Type | Command / Details | Exit Code | Result | Status | Source |
|------------------|---------------|-------------------|-----------|--------|--------|--------|
| Backend Stage 3 `pytest` (**LIVE PG16.16**) | INTEGRATION (**PG16 + SMTP TCP + Local FS**) | `TEST_DATABASE_URL="$TEST_DATABASE_URL" ./.venv/bin/pytest -v ../tests/backend` | `0` | **18 passed, 0 failed** (1 warning, `44.72s` `@verifier`); **127 routes**, **39 app tables** (`40` incl. `alembic_version`), migration `9cab53362cfd`; real localhost SMTP wire-protocol, binary PDF/PNG upload/download (`nosniff`, `400`, `413`, `403`), org invites, TOTP MFA, saved searches, integration status. (`redis-server` NOT installed — mocked unit test only; S3/MinIO & external SMTP not configured in VM.) | **PASS (`#67`, `#69`)** | `#67`, `#69` |
| `@ftw/api-client` & Mobile Stage 2/3 | LOCAL / FIXTURE | `npm run build && npm test` (`packages/api-client`), `typecheck` + `npm test` + `expo config --json` (`apps/mobile`) | `0` | `api-client` **21/21 pass** (5 suites); `mobile` **9/9 pass** (3 suites); **2 requested / 19 blocked** permissions unchanged. (`release-pack/v0.1.0-alpha.2/` predates `#68` screens!) | **PASS (`#68`, `#69`)** | `#68`, `#69` |
| Next.js `15.5.31` Web Stage 3 | BUILD / LOCAL | `npm run typecheck && NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 npm run build` + `next start` | `0` | **27 App Router routes** (+`/categories`, +`/suppliers/[id]`), **14/14** HTTP 200 smoke pass, `ZERO_AGROVERSE_REFS_OK`, `ZERO_HARDCODED_SECRETS_OK` | **PASS (`#70`, `#72`)** | `#70`, `#72` |
| **Stage 3 Live Playwright E2E + Visual QA (Chromium)** | **E2E (PG16 + FastAPI 127 routes + Next.js 27 routes)** | `tests/e2e/run_e2e.py` (Run ID `446470`, `chromium-1255`, `1280×900`, `390×844`, `360×800`, Arabic RTL) | `0` | **9 passed, 0 failed** (incl. `stage3_features_journey` `38.53s`: `/categories`, `/suppliers/[id]`, `/partners` tabs, saved searches reload, PNG upload w/ SHA-256, `/farmer` assisted draft & collections, double-opt-in org invite, full RFC 6238 TOTP MFA cycle, `/admin` live integration status); **0** `pageerror`, **0** unexpected `404`/`500`; **14 real PNG screenshots** (`docs/qa-screenshots/`); honest notes: sandboxed font `ERR_CERT_AUTHORITY_INVALID` + 2 unauth `401` console logs, Chromium only | **PASS (Chromium)** | `#73`, `#75` |
| Web visual polish (`UI-002` + `.btn-hero-outline`) | BUILD / LOCAL | `npm run typecheck && NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 npm run build` | `0` | Literal JSX backticks fixed across `trade`/`fpo`/`admin`; `.btn-hero-outline` high-contrast hero CTA (`page.tsx:105`, `globals.css:532`) | **PASS (`#80`, `#81`)** | `#80`, `#81` |
| **`v0.1.0-alpha.3` APK + AAB + Drive-Ready Pack** (incl. `MOB-001` + Stage 2/3 `#68` screens) | BUILD (**LOCAL TEST KEY**) | `release-pack/v0.1.0-alpha.3/` (`SHA256SUMS`, `manifest.json`, `store-assets/`, `policies/`, `docs/`, `logs/`) | `0` | APK `69,439,202` B (SHA-256 `08e697a1dc6b418f47289a901c2d064b985126268f6f9d15351012d49d40ecb6`), AAB `47,702,278` B (SHA-256 `b1a681847e6c9b18e6365af39d887ed71eda92dde4baf973333b8da351123124`); `zipalign -c -P 16`, ELF **30/30** 64-bit `.so`, `PAGE_ALIGNMENT_16K`, `bundletool validate`, `apksigner`/`jarsigner` PASS; **16/16** `MOB-001` + `#68` markers inside `1,392,300` B Hermes bundles (both APK & AAB); `secrets_found=NONE`; `alpha.1` & `alpha.2` intact | **PASS (`#82` — awaiting `@verifier` check)** | `#82` |
