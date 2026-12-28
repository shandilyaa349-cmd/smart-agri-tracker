# Deterministic AI & Trade Intelligence Test Report — Farmer-to-World

**Last Updated:** 2026-12-27  
**Architecture:** All 8 modules under `/api/v1/ai/*` are **deterministic-local** (`provider: "deterministic-local"`, `ai_used: false`, `paid_api_required: false`, `human_review_required: true`, `auto_action_taken: false`). **Zero paid LLM API keys required.**  
**Status:** **API CLIENT (`#31`, `#32`), BACKEND PG16 + PROMPT-INJECTION (`#33`, `#37`), AND PLAYWRIGHT E2E (`#44`) PASS**

---

## 1. Eight Modules Inventory & Test Status

| # | Endpoint | Purpose | Client Unit Test (`#31`, `#32`) | Backend Test (PG16 `#33`, `#37`) | Prompt-Injection Guard Test (`#33`) | Playwright E2E (`#44`) |
|---|----------|---------|----------------------------------|----------------------------------|-------------------------------------|------------------------|
| 1 | `POST /api/v1/ai/crop-draft` | Parse free-text input into structured crop-lot draft (never auto-publishes) | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | **PASS** (`intelligence_journey`) |
| 2 | `POST /api/v1/ai/rfq-assist` | Flag missing quantity, unit, dates, grade, packaging in buyer RFQ text | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | NOT RUN (UI route covered) |
| 3 | `POST /api/v1/ai/match-explain` | Explain deterministic rule-based match reasons & missing proof | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | NOT RUN (UI route covered) |
| 4 | `POST /api/v1/ai/research` | Return registered public/official source citations (no unconsented scraping) | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | NOT RUN (UI route covered) |
| 5 | `POST /api/v1/ai/compliance-checklist` | Origin/destination/crop evidence checklist (no legal guarantee or fake license) | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | **PASS** (`intelligence_journey`) |
| 6 | `POST /api/v1/ai/landed-cost` | Formula-transparent cost breakdown with explicit currency & assumptions (`p50=16.99ms`, `p95=35.42ms`) | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | **PASS** (`intelligence-landed-cost.png`) |
| 7 | `POST /api/v1/ai/message-draft` | Draft negotiation/inquiry message requiring human send approval | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | NOT RUN (UI route covered) |
| 8 | `POST /api/v1/ai/report` | Structured summary report scoped to authorized order/pool/items | **PASS** (`phase2.test.ts`) | **PASS** | **PASS** | NOT RUN (UI route covered) |

## 2. Hardening Guarantees Verified in Contract (`#30`, `#31`)
- `auto_action_taken: false` — never auto-publishes listings, never sends outbound emails/messages, never executes commercial commitments.
- `human_review_required: true` — UI must present results as editable drafts/checklists requiring user verification.
- `prompt_injection_warnings: string[]` — untrusted text containing injection patterns is flagged rather than executing tools or overriding permissions.
- `paid_api_required: false`, `ai_used: false` — zero hidden metered API cost.
- Unsloth is **not** installed or trained (see `docs/SKILL_MANIFEST.md`).
