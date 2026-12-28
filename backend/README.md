# Farmer-to-World Backend API

Modular Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic backend for the **Farmer-to-World** agricultural B2B marketplace (working title).

## Architecture & Guarantees
- **Database target:** PostgreSQL 16 (`psycopg[binary]`), with versioned Alembic migrations in `alembic/versions/`.
- **Local fallback:** SQLite is permitted **only** when `APP_ENV` is `development` or `test` (e.g., on machines without a PostgreSQL daemon). Setting `APP_ENV=production` rejects SQLite, weak/short `JWT_SECRET` values, `DEBUG=true`, and wildcard / `http://` / `localhost` `CORS_ORIGINS`.
- **Auth & Play compliance:** Stdlib `hashlib.scrypt` password hashing (no fragile native bcrypt/argon2 deps), JWT access + rotating refresh tokens with reuse-detection revocation (`PyJWT`), sliding-window rate limiting on auth endpoints, and real PII-anonymizing `DELETE /api/v1/auth/account`.
- **Marketplace model:** Facilitator-only — manual order status records (`is_escrow: false`), no payment custody, no fake government certificates (`verification_status: "unverified_user_upload"`), deterministic rule-based matching (`ai_used: false`).
- **Safety & integrity:** Strict tenant/org isolation, explicit member consent + atomic conditional stock deduction (anti-oversell) on FPO pooling, versioned quotes with atomic idempotent acceptance creating at most one Order, participant-isolated messaging with bidirectional block enforcement, UGC content reporting, and moderator/admin review queues.

## Local Quickstart (SQLite fallback)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=sqlite:///./ftw_dev.db
alembic upgrade head
python scripts/seed_dev.py
uvicorn app.main:app --reload --port 8000
```

## PostgreSQL 16 (Docker Compose)
See [`../infra/README.md`](../infra/README.md).

## Tests
```bash
./backend/.venv/bin/pytest -v tests/backend
```
Set `TEST_DATABASE_URL=postgresql+psycopg://...` to run the same suite against PostgreSQL 16.
