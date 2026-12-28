# API & PostgreSQL Test Report — Farmer-to-World

**Last Updated:** 2026-12-27  
**Status:** **PHASE 2 LIVE POSTGRESQL 16 PASS (`#33`, `#36`, `@verifier` `#37`!) — AWAITING `@qa-e2e`**

---

## 1. Live PostgreSQL 16 Environment (`#33`)
- **Database Server:** `psql (PostgreSQL) 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)` running on `127.0.0.1:5432`
- **Databases:** `farmer_to_world` (seeded) and `farmer_to_world_test`
- **Local Dev Credentials:** Stored **outside Git** at `/home/antigravity/.ftw_pg.env` (`chmod 600`; zero secrets committed)
- **Total Scale:** **114 FastAPI routes**, **37 SQLAlchemy tables** (`38` in PostgreSQL 16 including `alembic_version`)
- **Migration Chain:** `345d0301400a` (initial schema) → **`2f3ef5dba700`** (`phase2 stage2_3 trade and recovery`, with `server_default=sa.false()` on `users.email_verified`)
- **PG16 Migration Roundtrip:** `upgrade 345d0301400a -> upgrade head -> downgrade 345d0301400a -> upgrade head -> downgrade base -> upgrade head` (**exit 0**)

## 2. Live PostgreSQL 16 `pytest` Results (`#33`, `#36`, `@verifier` `#37`)
- **Command:** `TEST_DATABASE_URL="$TEST_DATABASE_URL" ./.venv/bin/pytest -v ../tests/backend`
- **Exit Code:** `0`
- **Result (post-`SEC-005..007` fixes):** **14 passed, 0 failed, 1 warning** (`starlette/testclient.py` anyio `DeprecationWarning`) — `41.94s` (`@backend` `#36`), **`33.86s` (`@verifier` independent re-run `#37`)**
- **Concurrency Race Tests Verified on Real PG16 (`test_concurrent_anti_oversell_and_refresh_rotation_postgres`):**
  - 5 concurrent FPO pooling threads: exact **1 × 201**, **4 × 409**, remaining balance `4 MT` (zero oversell!)
  - 5 concurrent refresh token rotation threads: exact **1 × 200**, **4 × 401** (atomic rotation + family revocation!)
- **All 8 `/api/v1/ai/*` deterministic modules + prompt-injection checks:** PASS

### Historical Baseline — Phase 1 SQLite 3 (`#14`, `#15`)
- `./backend/.venv/bin/pytest -v tests/backend` (SQLite 3): **10 passed, 0 failed, 1 warning** in `23.54s`, exit `0`.

## 3. Synthetic Seed Summary (`backend/scripts/seed_dev.py`, idempotent ×2 on PG16)
Exact row counts in `farmer_to_world`:
- `users=8`, `organizations=6`, `farms=4`, `crop_lots=4` (4×5 MT), `lot_contributions=4` (`consent_given=true`), `pooled_lots=1` (20 MT G9 Cavendish), `product_listings=1`, `buyer_rfqs=1`, `quotes=1` (v2 accepted), `orders=1` (`FTW-SEED-G9-001`, `is_escrow=false`), `official_sources=8`, `settlement_records=4` (INR 140,000 gross − 5,000 deductions = 135,000 net each).

## 4. Measured HTTP Latency Benchmarks — LIVE PostgreSQL 16 (`tests/perf/bench_api.py`)
- **Environment:** LOCAL VM, keep-alive `httpx.Client`, **`n=100` requests per endpoint**, **`concurrency=10`**, **exit 0** (`#33`). *(These reflect a small local synthetic seed — NOT production internet/large-dataset scale!)*

| Endpoint | OK / Err | p50 (ms) | p95 (ms) | p99 (ms) | Mean (ms) |
|----------|----------|----------|----------|----------|-----------|
| `GET /health` | 100 / 0 | `11.16` | `26.42` | `29.76` | `12.17` |
| `GET /ready` | 100 / 0 | `38.55` | `96.1` | `97.43` | `46.3` |
| `GET /api/v1/listings?q=Cavendish` | 100 / 0 | `93.08` | `135.68` | `174.72` | `97.38` |
| `GET /api/v1/rfqs?destination_country=AE` | 100 / 0 | `92.38` | `143.19` | `161.37` | `98.56` |
| `GET /api/v1/sources` | 100 / 0 | `57.29` | `98.62` | `112.93` | `59.54` |
| `GET /api/v1/me` | 100 / 0 | `83.7` | `183.09` | `187.67` | `89.76` |
| `POST /api/v1/ai/landed-cost` | 100 / 0 | `16.99` | `35.42` | `41.85` | `17.8` |

## 5. Stage 3 Infrastructure & Security Verification (`#67`, `@verifier` `#69`)
- **Scale & Migration Chain (LIVE PostgreSQL 16.16):** **127 FastAPI routes**, **39 SQLAlchemy tables** (`40` incl. `alembic_version`). Alembic: `345d0301400a -> 2f3ef5dba700 ->` **`9cab53362cfd`** (`stage3 invites mfa saved searches`, `server_default=sa.false()` on `users.mfa_enabled`). Roundtrip `upgrade head -> downgrade 2f3ef5dba700 -> upgrade head` exited `0`.
- **Stage 3 `pytest` on LIVE PostgreSQL 16.16:** `TEST_DATABASE_URL="$TEST_DATABASE_URL" ./.venv/bin/pytest -v ../tests/backend` → **18 passed, 0 failed, 1 warning** (`starlette/testclient.py` anyio `DeprecationWarning`) — `42.76s` (`@backend` `#67`), **`44.72s` (`@verifier` independent re-run `#69`)**, exit `0`.
- **Real Localhost SMTP Wire-Protocol Test:** PASS (`EHLO/MAIL FROM/RCPT TO/DATA` received by in-process localhost SMTP server; `dev_token` suppressed when SMTP sends!).
- **Real Local Binary Upload/Download Test:** PASS (PDF/PNG upload, SHA-256 verified download, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, fake `.pdf` executable rejected `400`, >10 MB rejected `413`, cross-tenant download rejected `403`, delete removes disk object).
- **Double-Opt-In Org Invites, RFC 6238 TOTP MFA, Saved Searches, Admin Integration Status:** ALL PASS (`403` wrong invite user / non-admin, `400` invite replay, secret encrypted at rest & shown once).
- **Docker Compose (`profiles: ["full"]`):** Added `redis:7-alpine`, `axllent/mailpit:latest`, `minio/minio:latest` (YAML verified: `['postgres', 'redis', 'mailpit', 'minio', 'backend']`).

## 6. Honest Live vs Mocked / Unconfigured Status
- **Live tested in VM:** PostgreSQL `16.16`, real localhost SMTP TCP wire protocol (in-process server), real local private filesystem binary upload/download (`backend/var/uploads`, gitignored).
- **Unit/mocked only (no daemon in VM):** `redis-server` is **NOT** installed in this VM (`RedisRateLimiter` atomic `INCR+EXPIRE` unit-tested with fake client; defaults honestly to single-process `in_memory`).
- **Not configured in VM:** External hosted SMTP provider and live S3/MinIO server (ready via `--profile full` Compose or hosted env vars).
- **Blocked:** Production hosting, TLS, and remote backup/restore drill remain **BLOCKED** pending owner infrastructure.
