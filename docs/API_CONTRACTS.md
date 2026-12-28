# API Contracts — Farmer-to-World (`/api/v1`)

**Last Updated:** 2026-12-27  
**Base Prefix:** `/api/v1` (plus `/health` and `/ready` at root)  
**Shared TypeScript Client:** `/packages/api-client/` (`@ftw/api-client@0.1.0`, `18/18` unit tests pass `#31`)  
**Sources:** `@backend` `#7` (Phase 1 — 77 routes) + `#30` (Phase 2 additive endpoints).

**Conventions:**
- Decimals serialized as precision-safe strings (`Numeric(18,4)`).
- Timestamps in ISO-8601 UTC.
- Errors: JSON `{detail, code?}` plus FastAPI `422` validation errors.
- Auth: `Authorization: Bearer <access_token>` (JWT access + rotating refresh token).

---

## 1. Health & Readiness
- `GET /health` — Liveness check.
- `GET /ready` — Database readiness check.

## 2. Authentication & Account (`/api/v1/auth`)
- `POST /register` `{email, password, full_name, role: "farmer"|"buyer"|"fpo_manager"|"exporter", organization_name?, country_code?, phone?}` → `TokenResponse` (`access_token`, `refresh_token`, `token_type`, `expires_in`, `user`). Public self-registration cannot assign `moderator`/`admin`.
- `POST /login` `{email, password}` → `TokenResponse`.
- `POST /refresh` `{refresh_token}` → rotated `TokenResponse` (atomic conditional `UPDATE ... WHERE revoked IS FALSE`; reuse revokes entire family).
- `POST /logout` `{refresh_token?}` → `{status:"logged_out"}`.
- `DELETE /account` `{confirm:"DELETE", password?}` (Bearer) → `{status:"deleted", anonymized_user_id}` (`email` anonymized to `deleted+<id>@deleted.invalid`).
- **Phase 2 (`#30`):**
  - `POST /forgot-password` `{email}` → `{status, adapter:"local_dev_no_smtp", message, dev_token?}` (`dev_token` **ONLY** in `development`/`test`!).
  - `POST /reset` `{token, new_password}` → `{status:"password_reset"}` (revokes all refresh tokens).
  - `POST /verify-email` `{token?}` → Bearer issues token (`dev_token?` in dev/test); with `token` marks `email_verified: true`.

## 3. Users, Organizations & Directory
- `GET /me`, `PATCH /me` `{full_name?, phone?, country_code?}` (Phase 2 adds `email_verified`, `email_verified_at?`).
- `GET/POST /organizations`, `GET /organizations/{id}`, `GET/POST /organizations/{id}/members`. *(Pre-launch limitation: direct email add; double-opt-in invite token flow deferred.)*
- `GET /suppliers?q=&org_type=&country_code=&limit=&offset=` → `{items, total, limit, offset}` (Phase 2).

## 4. Catalog, Farms, Crop Lots & FPO Pooling
- `GET /catalog/categories`, `GET /catalog/varieties?category_id=`
- `GET/POST /farms`, `GET/PATCH /farms/{id}`
- `GET /lots?q=&category=&grade=&status=&org_id=`, `POST /lots`, `GET/PATCH /lots/{id}`, `GET /lots/{id}/ledger`, `POST /lots/{id}/publish`
- `GET/POST /pooled-lots`, `GET /pooled-lots/{id}`, `POST /pooled-lots/{id}/contributions` `{lot_id, quantity, consent_given:true, agreed_farmer_rate?, currency_code?}` (enforces cross-org membership guard `#14` + atomic anti-oversell), `DELETE /pooled-lots/{id}/contributions/{contrib_id}`
- `GET/POST /collections` (Phase 2: collection hub weights, moisture, crates).
- `GET/POST /inspections` (Phase 2: quality grading, pass/fail, defect notes).

## 5. Listings, RFQs, Deterministic Matching, Quotes & Orders
- `GET /listings?q=&category=&grade=&origin_country=&min_qty=&max_price=&currency=&limit=&offset=` (returns `moderation_status=approved` only, filters blocked users), `GET /listings/mine`, `POST /listings`, `GET /listings/{id}`
- `GET /rfqs?q=&category=&grade=&destination_country=&status=&mine=&limit=&offset=`, `POST /rfqs`, `GET/PATCH /rfqs/{id}`, `POST /rfqs/{id}/close`
- `GET /matches/for-rfq/{rfq_id}`, `GET /matches/for-lot/{lot_id}` → `{engine:"deterministic-rule-v1", ai_used:false, matches:[{..., score, reasons[], missing_info[], limitations[]}]}`
- `GET /quotes`, `POST /quotes` `{rfq_id, seller_organization_id, lot_id?, pooled_lot_id?, quantity, unit, unit_price, currency_code, incoterm?, valid_until?, notes?, idempotency_key?}` (validates lot/pool ownership `#14`), `GET /quotes/{id}`, `POST /quotes/{id}/revise`, `POST /quotes/{id}/submit`, `POST /quotes/{id}/reject`, `POST /quotes/{id}/accept` `{idempotency_key?}` → `{quote, order, already_accepted}`
- `GET /orders`, `GET /orders/{id}`, `PATCH /orders/{id}/status` `{status, note?}` (**manual records only, `is_escrow: false`**)
- `GET/POST /orders/{order_id}/settlements` (Phase 2: accepted qty, agreed rate, disclosed deductions, computed `net_amount`, `is_escrow: false`).

## 6. Messaging, Safety, Documents & Trade Operations
- `GET/POST /conversations`, `GET/POST /conversations/{id}/messages` `{body}` (participant-isolated + bidirectional block enforcement).
- `POST /reports` `{target_type, target_id, reason, details?}`, `GET /reports/mine`
- `GET /blocks`, `POST /blocks` `{blocked_user_id, reason?}`, `DELETE /blocks/{blocked_user_id}`
- `GET/POST /documents`, `GET/DELETE /documents/{id}` (metadata only, forced `unverified_user_upload`, entity access guard `#14`).
- **Phase 2 Trade Operations (`#30`):**
  - `GET/POST /samples`, `PATCH /samples/{id}` (`requested|accepted|dispatched|received|rejected`)
  - `GET/POST /verifications` (`is_official_government_endorsement: false`)
  - `GET/POST /shipments` (manual milestones, `is_verified_live: false`, `source: "manual_record"`)
  - `GET/POST /disputes`, `PATCH /disputes/{id}` (`open|under_review|resolved|closed`)
  - `GET /notifications`, `POST /notifications/{id}/read`
  - `GET/POST /sources` (public read, moderator/admin write)
  - `GET/POST /partners/jobs` (`freight|warehouse|lab_inspection|packhouse`)
  - `GET/POST /saved-suppliers`, `DELETE /saved-suppliers/{id}`

## 7. Admin & Moderation (Role-Restricted: `moderator`/`admin`)
- `GET /admin/overview`
- `GET /admin/listings`, `POST /admin/listings/{id}/decision`
- `GET /admin/rfqs`, `POST /admin/rfqs/{id}/decision`
- `GET /admin/reports`, `POST /admin/reports/{id}/decision`
- `GET /admin/audit-logs`

## 8. Eight Deterministic-Local Intelligence Endpoints (`/api/v1/ai/*`, Phase 2 `#30`)
Every endpoint returns: `provider: "deterministic-local"`, `ai_used: false`, `paid_api_required: false`, `human_review_required: true`, `auto_action_taken: false`, `prompt_injection_warnings: string[]`.
- `POST /ai/crop-draft` `{text, default_country?}`
- `POST /ai/rfq-assist` `{text, default_destination?}`
- `POST /ai/match-explain` `{rfq_id, listing_id?}`
- `POST /ai/research` `{query, category?}`
- `POST /ai/compliance-checklist` `{crop_name, origin_country, destination_country}`
- `POST /ai/landed-cost` `{quantity, unit, fob_unit_price, currency_code, freight_total?, insurance_total?, packhouse_total?, inspection_total?, port_handling_total?, duty_pct?, other_fees_total?}`
- `POST /ai/message-draft` `{purpose, recipient_name?, crop_name?, quantity?, unit?, price_per_unit?, currency_code?, notes?}`
- `POST /ai/report` `{title?, order_id?, pooled_lot_id?, items?}`

## 9. Stage 3 Infrastructure & Security Endpoints (`#67` — Total 127 Routes)
- **RFC 6238 TOTP MFA (`app/auth/router.py`):**
  - `POST /api/v1/auth/mfa/setup` → `{secret, otpauth_uri, issuer, mfa_enabled:false}` (secret returned once; encrypted at rest via HMAC-SHA256 CTR + tag)
  - `POST /api/v1/auth/mfa/verify` `{code}` → `{status:"mfa_enabled", mfa_enabled:true}`
  - `POST /api/v1/auth/mfa/disable` `{code}` → `{status:"mfa_disabled", mfa_enabled:false}`
- **Double-Opt-In Org Invites (`app/accounts/router.py`):**
  - `POST /api/v1/organizations/{org_id}/invites` `{email, role}` → `{status:"invite_processed", adapter, message, dev_token?}` (neutral, zero enumeration)
  - `GET /api/v1/organizations/invites/mine` → invites matching current user's email
  - `POST /api/v1/organizations/invites/accept` `{token}` → single-use, email-matched (`403` on wrong user)
- **Binary Document Storage (`app/documents/router.py`, `MAX_UPLOAD_BYTES=10485760`):**
  - `POST /api/v1/documents/upload` (multipart/form-data: `organization_id`, `entity_type`, `entity_id`, `doc_type`, `notes?`, `file`; magic-byte validated PDF/JPEG/PNG/WEBP, UUID key, SHA-256, forces `unverified_user_upload`)
  - `GET /api/v1/documents/{doc_id}/download` (strict participant ACL, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `X-Document-SHA256`)
- **Saved Searches (`app/trade/router.py`):** `GET/POST /api/v1/saved-searches`, `DELETE /api/v1/saved-searches/{id}`
- **Admin Integration Status (`403` non-admin):** `GET /api/v1/integration-status` and `GET /api/v1/admin/integration-status` → `{email, storage, rate_limit, ai, payments, database}`
