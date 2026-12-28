# smart-agri-tracker
A smart agriculture project for crop planning, soil monitoring, and farm yield tracking.

---

## Farmer-to-World Marketplace Workspace (Working Title)

This repository now houses **Farmer-to-World** (working title, trademark clearance pending), a **new, completely independent** agriculture-only B2B marketplace connecting farmers, Farmer Producer Organizations (FPOs), and domestic/international buyers.

> **Status:** Pre-alpha local build (`v0.1.0-alpha.1`) — **NOT deployed live** and **NOT submitted to or approved by Google Play**. No payments, escrow, fake buyers, or government certifications are included.

### Repository Layout

| Path | Description |
|------|-------------|
| `/backend/` | Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy 2 + Alembic REST API (**127 routes**, **39 app tables**, migration `9cab53362cfd`) — verified on **LIVE PostgreSQL 16.16** (**18/18** pytest PASS incl. SMTP TCP wire-protocol, binary uploads, TOTP MFA, org invites, multi-threaded races, `#67`, `#69`). |
| `/infra/` | Dockerfile, Docker Compose (`postgres:16` + backend + `profiles: ["full"]` for `redis`/`mailpit`/`minio`), `.env.example`, backup/restore scripts, staging/production templates. |
| `/tests/` | `backend/` (`pytest`), `perf/` (`bench_api.py` p50/p95/p99), `e2e/` (Playwright live E2E — **8/8 PASS**, 11 screenshots in `docs/qa-screenshots/`, `#44`, `#45`). |
| `/packages/ui-tokens/` | Shared accessible design tokens (Forest Green `#135B45`, Mist White `#F5F7F2`, Ink `#122B25`, Harvest Gold `#D5A03A`). |
| `/packages/api-client/` | Shared TypeScript API client (**21/21** unit tests PASS, `#68`, `#69`). |
| `/apps/mobile/` | Expo `57.0.34` / React Native `0.86.3` Android-first app (API 36, 16 KB aligned, **2 requested / 19 blocked** permissions, **9/9** unit tests PASS, `v0.1.0-alpha.2` APK/AAB rebuilt w/ `MOB-001` `#63`; Stage 2/3 screens added `#68`). |
| `/apps/web/` | **Next.js `15.5.31` App Router + React `19.2.3` + TypeScript** marketplace (**27 routes** + `EN`/`HI`/`MR`/`AR` RTL switcher, `#70`), preserving static Play compliance HTML pages under `/apps/web/public/policy/`. |
| `/store-assets/` | Original SVG brand mark, exact-dimension Play Store icons/feature graphic, and Play Store listing copy. |
| `/scripts/android/` | Reproducible Android build, 16 KB alignment check, AAB verification, and local test keystore helper scripts. |
| `/.github/workflows/` | CI workflow running backend, mobile, and Android build/verification checks. |
| `/release-pack/` | Packaged build verification logs, checksums, and release manifest (large binaries gitignored; zero keystores/secrets). |
| `/docs/` | Master Prompt Section 12 docs (`PRODUCT_REQUIREMENTS`, `ARCHITECTURE`, `DESIGN_SYSTEM`, `SCREEN_MATRIX` 92 IDs, `DATA_MODEL` 37 tables, `API_CONTRACTS`, `ROLE_MATRIX`, `TEST_PLAN`, `ARCHITECTURE_AUDIT`, `API_TEST_REPORT`, `AI_AGENT_TEST_REPORT`, `SECURITY_AUDIT`, `BUG_TRACKER`, `BUILD_STATUS`, `DEPLOYMENT`, `PILOT_OPERATIONS`), Play compliance guides (`POLICY_AUDIT`, `REVIEWER_INSTRUCTIONS`, `DRIVE_RELEASE_PACK_GUIDE`, `SKILL_MANIFEST`), and `qa-screenshots/`. |

### Release & Compliance Deliverables

- [PLAY_STORE_CHECKLIST.md](./PLAY_STORE_CHECKLIST.md) — Play compliance & release gate checklist
- [ANDROID_BUILD_GUIDE.md](./ANDROID_BUILD_GUIDE.md) — Reproducible local Android build, API 36, 16 KB verification & signing guide
- [PLAY_CONSOLE_SETUP.md](./PLAY_CONSOLE_SETUP.md) — Play Console onboarding, Play App Signing & track progression
- [DATA_SAFETY_WORKSHEET.md](./DATA_SAFETY_WORKSHEET.md) — Truthful Google Play Data Safety mapping
- [RELEASE_TEST_REPORT.md](./RELEASE_TEST_REPORT.md) — Exact executed commands, exit codes, commits, hashes & test results
- [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) — Honest readiness matrix, blockers & owner next actions
- [RELEASE_NOTES.md](./RELEASE_NOTES.md) — Play Console "What's new" (≤ 500 chars) & detailed v0.1.0-alpha.1 notes
- [docs/POLICY_AUDIT.md](./docs/POLICY_AUDIT.md) — 2026 Google Play, India DPDP Act/Rules & blueprint reference audit
- [docs/REVIEWER_INSTRUCTIONS.md](./docs/REVIEWER_INSTRUCTIONS.md) — Restricted reviewer access template
- [docs/DRIVE_RELEASE_PACK_GUIDE.md](./docs/DRIVE_RELEASE_PACK_GUIDE.md) — Versioned Drive structure (upload currently blocked; no secrets rule)
- [docs/SKILL_MANIFEST.md](./docs/SKILL_MANIFEST.md) — Reference-only manifest of 5 recommended GitHub engineering skills (not installed)

### Safety & Boundary Guarantees
- Independent from `AGROVERSE-AI-` and `agroverse-mobile-testers`.
- Zero committed secrets, keystores, passwords, or `.env` credentials.
- Release builds refuse silent connections to `localhost` or private LAN IPs.
