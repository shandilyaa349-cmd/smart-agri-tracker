# Farmer-to-World Playwright E2E Suite

End-to-end & visual QA suite covering the live FastAPI + PostgreSQL 16 backend and the Next.js production server (`next start`).

## Prerequisites
- Preinstalled Python Playwright (`/opt/pyenv/shims/python3`) and browsers in `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright`.
- Live PostgreSQL 16 database migrated (`alembic upgrade head`) and seeded with `[SYNTHETIC]` fixtures (`backend/scripts/seed_dev.py`).
- Built Next.js web app in `/apps/web/` (`npm run build`).

## Running
```bash
E2E_DATABASE_URL="postgresql+psycopg://USER:PASS@127.0.0.1:5432/farmer_to_world" \
E2E_SEED_PASSWORD="<local-dev-seed-password>" \
/opt/pyenv/shims/python3 tests/e2e/run_e2e.py
```

Pass `--reuse-servers` if FastAPI (`127.0.0.1:8000`) and Next.js (`127.0.0.1:3000`) are already running.

## Artifacts
- Screenshots are written to `docs/qa-screenshots/`.
- Structured results JSON is written to `tests/e2e/results.json`.

## Journeys Covered
1. Public marketplace routes & responsive overflow (`1280x900`, `390x844`, `360x800`) + Arabic RTL toggle.
2. Auth flows (register farmer, login, logout, invalid login error, forgot/reset password via local dev adapter).
3. Farmer journey (create farm -> create crop lot -> reload persistence -> matching RFQs).
4. FPO journey (members, pooled lot `4 x 5 mt = 20 mt` G9 Cavendish banana, ledger).
5. Buyer journey (post RFQ -> deterministic matches -> compare quotes -> single quote acceptance -> order `is_escrow: false`).
6. Shared trade (message thread, shipment milestone / dispute, notifications).
7. Intelligence (Landed-Cost Estimator, Compliance Checklist, Crop Draft with `no paid AI API` & human review flags).
8. Admin/Moderation (listing/RFQ moderation queues, source registry, audit logs).
