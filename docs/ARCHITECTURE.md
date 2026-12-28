# System Architecture — Farmer-to-World

**Last Updated:** 2026-12-27  
**Pattern:** Modular monorepo, single modular FastAPI backend + PostgreSQL 16 database, shared TypeScript packages, Next.js App Router web app, Expo/React Native Android-first mobile app.

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
    subgraph Clients
        Web["Next.js App Router (/apps/web)\nPublic SSR/Catalog, Workspaces,\nEN/HI/MR/AR (RTL) + Policy Pages"]
        Mobile["Expo / React Native (/apps/mobile)\nAndroid API 36, Hermes, 16 KB\nSecureStore + AsyncStorage Drafts"]
    end

    subgraph SharedPackages["Shared TypeScript Packages"]
        Tokens["@ftw/ui-tokens\nBrand Palette, Spacing,\n44px+ Touch Targets"]
        Client["@ftw/api-client\nTyped Fetch, Single-Flight 401 Refresh,\nRelease HTTPS/Localhost Guard"]
    end

    subgraph Backend["FastAPI Modular Backend (/backend/app)"]
        API["REST API /api/v1/*\nAuth, Accounts, Catalog, Farms, FPO,\nRFQ, Matching, Quotes, Orders,\nMessages, Moderation, Documents,\nSamples, Verifications, Shipments,\nDisputes, Notifications, Sources,\nCollections, Inspections, Partners,\nSettlements, Admin, Deterministic AI"]
        Guard["Security & Guards\nscrypt Hashing, JWT Rotation,\nTenant Isolation, Prod Secret Guard,\nIn-Memory Rate Limiter (Single-Process)"]
    end

    subgraph Data["Persistence & Tooling"]
        PG[("PostgreSQL 16\n(SQLite 3 local dev fallback ONLY)\nAlembic Migrations\nImmutable Ledger & Audit Logs")]
        LocalAI["Deterministic Local Engine\nrule-based matching & 8 /ai/* helpers\n(No paid LLM API required)"]
        CI["GitHub Actions CI & Android Scripts\npytest, tsc, unit tests, bundletool,\nzipalign/ELF 16 KB checks"]
    end

    Web --> Tokens
    Web --> Client
    Mobile --> Tokens
    Mobile --> Client
    Client -->|HTTPS JSON + Bearer JWT| API
    API --> Guard
    Guard --> PG
    API --> LocalAI
```

## 2. Repository Structure

| Path | Responsibility |
|------|----------------|
| `/backend/` | Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy 2 + Alembic modular REST API (`/api/v1/*`). |
| `/infra/` | Dockerfile (`python:3.12-slim`, non-root), Docker Compose (`postgres:16-alpine` + backend), env templates, backup/restore shell scripts. |
| `/packages/ui-tokens/` | Shared design tokens (`#135B45`, `#F5F7F2`, `#122B25`, `#D5A03A`, dark `#102522` / `#B4E1C7`). |
| `/packages/api-client/` | Zero-runtime-dependency TypeScript API client (`fetch` + `AbortController` + validators + release URL guard). |
| `/apps/mobile/` | Expo `57.0.34` / React Native `0.86.3` / React `19.2.3` Android-first app (API 36, NDK `28.2.13676358`, 16 KB page-size aligned). |
| `/apps/web/` | Phase 2 Next.js App Router + React 19 + TypeScript full-stack marketplace (preserving static Play compliance HTML pages under `/apps/web/public/policy/`). |
| `/store-assets/` | Original SVG brand mark, exact PNG Play Store assets, Play Store listing copy. |
| `/scripts/android/` | Reproducible local build, 16 KB alignment check, AAB verification, and outside-repo local test keystore scripts. |
| `/.github/workflows/` | CI pipeline validating backend, mobile, and Android build/alignment gates. |
| `/release-pack/` | Tracked verification logs, `SHA256SUMS`, and `manifest.json` (large APK/AAB binaries gitignored). |
| `/tests/` | `backend/` (`pytest`), `perf/` (`bench_api.py`), `e2e/` (Playwright desktop + mobile). |
| `/docs/` | Master Prompt Section 12 docs, 92-screen matrix, Play policy audit, reviewer instructions, Drive guide, skill manifest, QA screenshots. |

## 3. Core Architectural Decisions

- **Modular Monolith First:** Single FastAPI service + single PostgreSQL 16 DB avoids premature microservices cost and simplifies transactional anti-oversell guarantees (`SELECT FOR UPDATE` on Postgres + conditional atomic `UPDATE`).
- **Deterministic Matching & Local Intelligence:** Basic matching and all 8 trade-intelligence assistants run deterministically locally (`ai_used: false`, `paid_api_required: false`) so core trade workflows never fail due to missing LLM API keys.
- **No Paid Auth/SMS Dependencies:** Auth uses stdlib `hashlib.scrypt`, JWT access + rotating refresh tokens with reuse-detection family revocation. Password reset / email verification use a clearly labeled `local_dev_no_smtp` adapter in dev/test only.
- **Release Safety Boundary:** Mobile (`validateApiBaseUrl`) and Web (`NEXT_PUBLIC_API_BASE_URL`) refuse silent connections to `localhost` / private LAN IPs in production/release builds.
- **Static Policy Preservation:** Existing Play Store compliance HTML pages (`privacy.html`, `terms.html`, `support.html`, `delete-account.html`) remain preserved under `/apps/web/public/policy/` alongside Next.js App Router routes.
- **Honest External Dependencies:** Object storage (S3-compatible binary uploads), Redis/gateway distributed rate limiting, live SMTP/SMS, and live carrier/payment APIs are **not yet provisioned**; database records enforce metadata-only (`unverified_user_upload`) and manual status tracking (`is_escrow: false`, `is_verified_live: false`).

## 4. Planned Trade Lifecycle State Machines

```mermaid
flowchart LR
    subgraph Supply["Supply (Crop Lot)"]
        S1[draft] --> S2[review] --> S3[published] --> S4[reserved] --> S5[allocated] --> S6[fulfilled/expired]
    end
    subgraph RFQ["Buyer Requirement (RFQ)"]
        R1[draft] --> R2[review] --> R3[open] --> R4[quotes_received] --> R5[accepted] --> R6[fulfilled/closed/expired]
    end
    subgraph Order["Manual Order (is_escrow: false)"]
        O1[confirmed] --> O2[docs_pending] --> O3[ready] --> O4[dispatched] --> O5[delivered] --> O6[reconciled]
    end
```
