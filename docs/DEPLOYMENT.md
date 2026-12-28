# Deployment & Operations Guide — Farmer-to-World

**Last Updated:** 2026-12-27  
**Current Live Deployment Status:** **NOT DEPLOYED (BLOCKED — pending owner cloud/hosting account, domain, TLS, and secrets).**

> Never deploy with `APP_ENV=development`, weak/default `JWT_SECRET`, SQLite, wildcard/localhost `CORS_ORIGINS`, or committed `.env` files.

---

## 1. Component Hosting Topology (Recommended Low-Cost Production Setup)

| Component | Artifact / Folder | Recommended Target | Notes |
|-----------|-------------------|--------------------|-------|
| **PostgreSQL 16 DB** | Managed Postgres 16 (or `infra/docker-compose.yml` for self-hosted/staging) | Managed PostgreSQL 16 with automated daily backups & encrypted storage | Required for `SELECT FOR UPDATE`, concurrency, and full-text search. |
| **Backend REST API** | `/backend/` + `/infra/Dockerfile` (`python:3.12-slim`, non-root) | Container host behind HTTPS/TLS reverse proxy (`https://api.<owner-domain>`) | Expose `/health` and `/ready` for readiness probes. |
| **Web App (Next.js) + Policy Pages** | `/apps/web/` (including preserved `/apps/web/public/policy/*.html`) | Vercel / Cloudflare Pages / Netlify / Node container (`https://<owner-domain>`) | Set `NEXT_PUBLIC_API_BASE_URL=https://api.<owner-domain>` at build time. |
| **Android App (Google Play)** | `/apps/mobile/` + Owner Play Upload Key | Google Play Console (`Internal` → `Closed` → `Production`) | Set `EXPO_PUBLIC_API_BASE_URL=https://api.<owner-domain>` at build time. Never upload local test key! |

## 2. Required Production Environment Variables (Placeholders Only)

See `/infra/env.production.example` and `/infra/env.staging.example`.
- `APP_ENV=production`
- `DEBUG=false` (enforced by startup guard!)
- `DATABASE_URL=postgresql+psycopg://<USER>:<STRONG_PASSWORD>@<HOST>:5432/<DB>?sslmode=require`
- `JWT_SECRET=<CRYPTOGRAPHICALLY_RANDOM_64+_CHAR_SECRET>` (enforced by startup guard!)
- `CORS_ORIGINS=https://<owner-domain>` (strict HTTPS origin list — wildcards, `http://`, and `localhost` are rejected in production!)
- `NEXT_PUBLIC_API_BASE_URL=https://api.<owner-domain>` (web)
- `EXPO_PUBLIC_API_BASE_URL=https://api.<owner-domain>` (mobile release build)
- Do **NOT** set `ALLOW_PRODUCTION_SEED=I_UNDERSTAND_SYNTHETIC_DATA` in real production!

## 3. Deployment Sequence (Staging First, Then Production)

1. Provision PostgreSQL 16 database and verify TLS connection.
2. Build container image from `/infra/Dockerfile`.
3. Run migrations **before** switching traffic: `alembic upgrade head`.
4. Start backend container and verify `GET /health` and `GET /ready` return `200 OK`.
5. Run smoke checks against staging (register → login → create lot → create RFQ → match → delete disposable test account).
6. Deploy `/apps/web/` with `NEXT_PUBLIC_API_BASE_URL` pointing to the HTTPS API; confirm `/privacy`, `/terms`, `/support`, `/delete-account`, and `/policy/privacy.html` return `200 OK` over HTTPS.
7. Update `[OWNER_SUPPORT_EMAIL]`, `[OWNER_LEGAL_NAME_OR_ENTITY]`, `[GRIEVANCE_OFFICER_NAME]`, and `[OWNER_WEBSITE_HTTPS]` across web policy pages.
8. Rebuild Android `.aab` using the **owner's real Play upload key** (outside Git) and `EXPO_PUBLIC_API_BASE_URL=https://api.<owner-domain>`.

## 4. Backup, Restore & Rollback

- **Backup script:** `infra/scripts/backup_postgres.sh` (syntax validated; live execution drill **NOT RUN** yet in VM).
- **Restore script:** `infra/scripts/restore_postgres.sh` (test restore into a scratch DB monthly before relying on backups!).
- **Rollback:** Keep previous immutable container tag and DB snapshot before running any Alembic migration. Check migration reversibility (`alembic downgrade -1`) in staging first.

## 5. Production Readiness Hardening Needed Before Public Scale
- Replace single-process in-memory rate limiter with Redis / reverse-proxy gateway rate limiting.
- Provision S3-compatible private object storage with short-lived signed URLs + malware scanning for binary document/photo uploads.
- Configure real transactional SMTP provider for password reset & email verification (disable `local_dev_no_smtp` behavior — already restricted to `development`/`test`!).
- Enable admin MFA and dual-reviewer separation on sensitive moderation/verification actions.
- Set up uptime monitoring, structured centralized logging (zero PII/tokens logged!), and error alerting.
