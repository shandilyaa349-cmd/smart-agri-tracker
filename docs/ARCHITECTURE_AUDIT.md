# Architecture Audit — Farmer-to-World

**Last Updated:** 2026-12-27  
**Scope:** Independent architectural assessment of the Farmer-to-World monorepo as of Phase 1 (`#20`) and Phase 2 transition.

---

## 1. Strengths Verified
- **Clean Boundary:** Completely separate repository from `AGROVERSE-AI-` and `agroverse-mobile-testers`; zero shared credentials, DBs, or branding.
- **Pragmatic Modular Monolith:** Single FastAPI service + PostgreSQL 16 schema with clean per-domain modules (`auth`, `accounts`, `catalog`, `farms`, `fpo`, `rfq`, `matching`, `quotes`, `orders`, `messages`, `moderation`, `documents`, `trade`, `admin`, `ai`).
- **Shared Cross-Platform Contracts:** `@ftw/ui-tokens` and `@ftw/api-client` (zero runtime deps) keep web and mobile consistent without forcing identical native/web UI trees.
- **Zero Paid Dependency Lock-in:** Core marketplace, deterministic matching, and 8 local intelligence helpers require zero paid LLM/SMS/payment APIs.
- **Mobile Minimalism & 16 KB Readiness:** Narrow native dependency footprint (`expo@57.0.34`, `rn@0.86.3`, NDK `28.2.13676358`, `useLegacyPackaging: false`) passes build-time API 36 and 30/30 64-bit ELF 16 KB alignment checks (`#16`, `#17`).
- **Honest Compliance Architecture:** Non-escrow flags, `unverified_user_upload` documents, explicit pre-launch `delete-account.html`, and strict `APP_ENV=production` secret/CORS/SQLite startup guards.

## 2. Structural Risks & Technical Debt (Honest Assessment)
| Risk | Current State | Impact | Mitigation / Target Stage |
|------|---------------|--------|---------------------------|
| **Single-process rate limiter** | In-memory sliding window (`backend/app/core/`) | Bypassed/inconsistent across multiple API workers or restarts | Replace with Redis or gateway/reverse-proxy rate limiting before multi-replica production. |
| **No real object storage yet** | `document_records` stores metadata only | Users cannot upload real photos/certs securely | Provision S3-compatible private bucket + signed short-lived URLs + AV scan before full pilot. |
| **Direct email org invites** | `POST /organizations/{id}/members` adds by email directly (`LIM-001`) | Missing double-opt-in invitation consent flow | Build tokenized invite + accept workflow before public onboarding. |
| **No live SMTP/email delivery** | `local_dev_no_smtp` dev/test adapter (`LIM-004`) | Password reset / email verification cannot reach real users | Integrate approved transactional SMTP provider before staging/pilot. |
| **PostgreSQL 16 live concurrency verification** | Phase 1 tested SQLite 3 ONLY; Phase 2 live PG16 suite in progress | SQLite cannot validate `SELECT FOR UPDATE` / concurrent pool races | Wait for `@backend` Phase 2 PG16 pytest & benchmark report (`docs/API_TEST_REPORT.md`). |
| **No admin MFA / dual-approval** | Role check only (`moderator`/`admin`) | Higher blast radius on privileged account compromise | Add MFA and dual-reviewer audit separation pre-launch. |
| **Two static web surfaces during transition** | Phase 1 static HTML preserved in `/apps/web/public/policy/` alongside Phase 2 Next.js App Router | Risk of policy text drift between Next.js routes and static HTML | Designate single source of truth / keep policy copies synchronized before launch. |
| **No runtime Android device/emulator test yet** | Build-time checks only (`#16`, `#17`) | Possible runtime layout/perf/memory issues on low-end hardware | Run physical Android + 16 KB emulator QA + memory profiling (`answer/17492799`). |

## 3. Verdict
**Architecture is sound for pre-alpha / controlled pilot development**, with zero premature microservices complexity and clean security boundaries. Scaling to public multi-tenant production requires closing the listed operational gaps (PostgreSQL 16 live validation, distributed rate limiting, real SMTP, S3 private storage, admin MFA, and physical device QA).
