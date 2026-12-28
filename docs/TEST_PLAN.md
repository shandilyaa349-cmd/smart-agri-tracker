# QA & Test Plan — Farmer-to-World

**Last Updated:** 2026-12-27  
**Evidence Policy:** Mark `PASS` only for an executed, relevant test. Explicitly distinguish `LOCAL`, `FIXTURE`, `SQLITE 3`, `POSTGRESQL 16`, `BUILD`, `E2E (PLAYWRIGHT)`, `EMULATOR`, `PHYSICAL DEVICE`, `STAGING`, and `LIVE`. Never mark unexecuted items as passed.

---

## 1. Test Lanes & Scope

| Lane | Tool / Suite | Target | Status |
|------|--------------|--------|--------|
| **Backend Unit & API Integration (SQLite 3)** | `pytest -v tests/backend` | Auth, RBAC, IDOR, lots, pooling, RFQ, matching, quotes, orders, UGC, prod guards | **PASS (Phase 1 SQLite — 10/10, `#15`)** |
| **Backend Integration (PostgreSQL 16.16)** | `TEST_DATABASE_URL="$TEST_DATABASE_URL" ./.venv/bin/pytest -v ../tests/backend` | Clean Alembic migrations (`2f3ef5dba700`), `SELECT FOR UPDATE`, multi-threaded anti-oversell & refresh rotation races | **PASS (LIVE PG16 — 14/14, `#33`, `#36`, `@verifier` `#37`)** |
| **API Performance Benchmarks** | `/tests/perf/bench_api.py` | Measure actual p50/p95/p99 HTTP latency against PG16 (`n=100`, `c=10`, local synthetic seed) | **PASS (`#33` — see `docs/API_TEST_REPORT.md`)** |
| **Deterministic AI / Intelligence & Prompt Injection** | `pytest` + Playwright | All 8 `/api/v1/ai/*` helpers (`ai_used: false`, `paid_api_required: false`, no auto-publish/auto-send, injection warnings) | **PASS (PG16 8/8 `#33`; E2E 3/3 `#44`)** |
| **Shared TypeScript Client & Mobile Unit Tests** | `npm test` + `tsc --noEmit` | URL guard, validators, 401 refresh, offline draft queue, Phase 2 client methods | **PASS (`18/18` api-client, `7/7` mobile `#31`, `#32`)** |
| **Web E2E & Visual QA (Playwright)** | `tests/e2e/run_e2e.py` (Chromium `1.65.2`) | Live Next.js `next start` + FastAPI + PG16 (`1280×900`, `390×844`, `360×800`, RTL Arabic toggle, 11 screenshots) | **PASS (8/8 journeys, exit 0, `#44`; Firefox/WebKit NOT RUN)** |
| **Android Build, Alignment & Signing** | `scripts/android/*`, `bundletool`, `aapt2`, `apksigner`, ELF | API 36, 16 KB page-size (`zipalign` + ELF `PT_LOAD`), embedded Hermes bundle, checksums | **PASS (BUILD — `#16`, `#17`; local test key only)** |
| **Android Emulator (16 KB) & Physical Device** | Real Android hardware + 16 KB emulator | Slow/offline draft sync, 44px+ tap targets, memory profiling (`answer/17492799`), Play Store phone screenshots | **NOT RUN / BLOCKED (no hardware/emulator)** |
| **Security & Boundary Audit** | Independent read-only `@verifier` + secret/AGROVERSE scan | Tenant isolation (`SEC-001..007` fixed), auth/JWT rotation, secrets, keystores, prohibited claims | **PASS (Phase 1 `#20` + Phase 2 `#37`)**; final docs pass pending |
| **Backup / Restore Drill** | `infra/scripts/backup_postgres.sh` & `restore_postgres.sh` | Clean Postgres 16 dump & restore verification | **NOT RUN** (syntax verified only) |
| **Staging & Production Smoke / Rollback** | Hosted HTTPS + managed PG16 | Live TLS, CORS, reviewer accounts, monitoring, rollback | **BLOCKED (pending owner hosting)** |

## 2. Critical End-to-End Scenarios Covered
1. **Farm-to-Order Happy Path:** Register farmer → create farm & crop lot → approve listing → FPO pools 4 × 5 mt = 20 mt G9 Cavendish with consent → buyer posts 20 mt RFQ → deterministic matching explains reasons/limitations → seller submits versioned quote → buyer accepts quote **once** (atomic idempotency) → single manual order (`is_escrow: false`) created → manual shipment milestone & settlement record logged.
2. **Negative & Security Cases:** Unrelated FPO attempting to pool another farmer's lot (`403`); quote referencing another org's lot (`403`); duplicate refresh token reuse (revokes entire family, `401`); cross-tenant document attachment (`403`); concurrent pooling/allocation race (no oversell); blocked user message rejection; production config rejecting weak `JWT_SECRET`, `DEBUG=true`, SQLite, and wildcard/localhost CORS.
3. **Offline & Retry:** Mobile crop lot draft persisted in AsyncStorage without network; sync stops cleanly offline and retries idempotently via `client_draft_id`.
4. **Compliance UX:** In-app Delete Account (`DELETE /api/v1/auth/account`), public web `delete-account.html` honest state (draft-only when unauthenticated / live endpoint when signed in), UGC report & block controls, `EN`/`HI`/`MR`/`AR` RTL layout toggle.
5. **Prohibited-Action Guard:** No live promotional emails, SMS, payments, or external commercial commitments executed during QA.
