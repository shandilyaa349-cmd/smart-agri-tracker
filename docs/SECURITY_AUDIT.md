# Security Audit — Farmer-to-World

**Last Updated:** 2026-12-27  
**Independent Phase 1 Auditor:** `@verifier` (`#13`, `#15`, `#17`, `#20`) — read-only audit  
**Phase 2 Re-Audit Status:** **PENDING** (awaiting `@backend` Phase 2 PG16, `@web-app`, `@qa-e2e`, and `@verifier` final pass)

---

## 1. Controls Implemented & Verified

| Domain | Control | Evidence |
|--------|---------|----------|
| **Secrets & Keystores** | Zero hardcoded API keys, JWT secrets, passwords, or custom keystores in Git; local test keystore stored outside repo (`chmod 600`); `.apk`/`.aab`/`.jks`/`.env` gitignored | `@verifier` `#17`, `#20` (`NONE_LEAKED_IN_GIT_STATUS`) |
| **Repository Boundary** | `AGROVERSE-AI-` and `agroverse-mobile-testers` completely untouched | `@verifier` `#20` |
| **Password Hashing** | Stdlib `hashlib.scrypt` salted hash (never returned by API) | `@backend` `#12`, `@verifier` `#13` |
| **JWT & Sessions** | Access + refresh tokens with atomic conditional `UPDATE ... WHERE revoked IS FALSE` rotation and reuse-detection family revocation | Fixed `#14`, verified `#15` |
| **Production Startup Guard** | `APP_ENV=production` rejects `DEBUG=true`, weak/default `JWT_SECRET`, SQLite `DATABASE_URL`, and wildcard/`http://`/`localhost` `CORS_ORIGINS` | `@backend` `#12`, `@verifier` `#13` |
| **Tenant / IDOR Isolation** | FPO cross-org pooling requires caller membership in `lot.organization_id`; quote `lot_id`/`pooled_lot_id` ownership verified; document attachment entity access verified | Fixed `#14`, verified `#15` |
| **UGC & Abuse Safety** | `/reports`, `/blocks`, moderator queues, bidirectional block checks in messaging & listing search; in-app mobile report/block UI | `@verifier` `#13`, `#20` |
| **Account Deletion** | `DELETE /api/v1/auth/account` (`confirm: "DELETE"`, optional password check) anonymizes PII, disables account, revokes refresh tokens | `@backend` `#12`, `@mobile` `#11` |
| **Mobile Transport & Storage** | Release URL guard blocks empty/`http://`/`localhost`/private IPs; `expo-secure-store` (Keystore) for tokens; AsyncStorage drafts only; `allowBackup=false`; no `usesCleartextTraffic=true`; 19 invasive permissions stripped via `tools:node="remove"` | `@verifier` `#17`, `#20` |
| **AI / Prompt-Injection Hardening** | 8 `/api/v1/ai/*` modules are deterministic-local (`ai_used: false`, `auto_action_taken: false`, `human_review_required: true`) with `prompt_injection_warnings` | Phase 2 testing pending (`@backend` + `@qa-e2e`) |

## 2. Resolved Security Findings (`#13`→`#15` & `#34`→`#37`)
- **SEC-001 (HIGH):** Cross-tenant FPO pooling IDOR in `backend/app/fpo/router.py` — **FIXED & VERIFIED** (`#14`, `#15`).
- **SEC-002 (MEDIUM):** Unvalidated `lot_id`/`pooled_lot_id` ownership in `backend/app/quotes/router.py` — **FIXED & VERIFIED** (`#14`, `#15`).
- **SEC-003 (MEDIUM):** Non-atomic refresh token rotation in `backend/app/auth/router.py` — **FIXED & VERIFIED** (`#14`, `#15`, multi-threaded PG16 race `#33`, `#37`).
- **SEC-004 (MEDIUM):** Cross-tenant document attachment in `backend/app/documents/router.py` — **FIXED & VERIFIED** (`#14`, `#15`).
- **SEC-005 (MEDIUM):** `create_inspection` missing ownership checks on optional `lot_id`/`pooled_lot_id`/`collection_id` in `backend/app/trade/router.py` — **FIXED & VERIFIED** (`#36`, `#37`, negative `403` test on PG16).
- **SEC-006 (MEDIUM):** `create_sample` missing `rfq_id`/`listing_id` org ownership checks in `backend/app/trade/router.py` — **FIXED & VERIFIED** (`#36`, `#37`, negative `403` test on PG16).
- **SEC-007 (MEDIUM):** `create_order_settlement` permitted buyer org to record farmer settlements in `backend/app/trade/router.py` — **FIXED & VERIFIED** (`#36`, `#37`, restricted to `seller_organization_id` or mod/admin + recipient existence check + negative `403` test on PG16).

## 3. Stage 3 Security Controls Verified (`#67`, `@verifier` `#69`)
- **Double-opt-in org invites (`org_invites`)**: single-use, email-matched (`403` wrong user, `400` replay), neutral response prevents email enumeration.
- **RFC 6238 TOTP MFA (pure stdlib `core/mfa.py`)**: constant-time compare, encrypt-then-MAC at rest (HMAC-SHA256 CTR + tag), refuses overwriting active MFA, secret shown once at setup.
- **Binary Upload Hardening (`core/storage.py`)**: 10 MB cap (`413`), magic-byte validation (`PDF/JPEG/PNG/WEBP`, fake `.pdf` executable rejected `400`), random UUID key (zero path traversal), SHA-256 checksum, entity ACL (`403`), `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`.
- **Real SMTP Wire Protocol (`core/email.py`)**: stdlib `smtplib`; suppresses `dev_token` when real SMTP sends.
- **Hybrid Redis Rate Limiter (`core/rate_limit.py`)**: atomic `INCR+EXPIRE` when `REDIS_URL` connects (mock-tested only; `redis-server` not installed in VM).

## 4. Open Security Gaps Before Public Production
- **External `redis-server`, SMTP provider & S3/MinIO server** — adapters implemented & tested locally/mocked, but live hosted services are **not provisioned yet**.
- **Antivirus scanning on uploaded binaries** — magic-byte checks active, external AV scan (e.g., ClamAV) not yet wired.
- **Dual-reviewer separation on privileged moderation/verification actions** — MFA added, dual-reviewer workflow still deferred.
- **Owner production Play upload key** — `v0.1.0-alpha.2` uses local test key only.
- **Dependency CVE scan & DAST / penetration test** — **NOT RUN** in this VM; schedule prior to public launch.
