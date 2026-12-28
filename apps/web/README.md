# Farmer-to-World Web App (`@ftw/web`)

Next.js (App Router) + React 19 + TypeScript B2B agricultural marketplace connected to the FastAPI backend.

## Preserved Static Play Store Compliance Pages
The original static HTML/CSS/JS compliance pages are preserved verbatim under `/public/policy/` (and rewritten for legacy `.html` URLs in `next.config.ts`):
- `/policy/index.html`
- `/policy/privacy.html` (also served at `/privacy.html`)
- `/policy/terms.html` (also served at `/terms.html`)
- `/policy/support.html` (also served at `/support.html`)
- `/policy/delete-account.html` (also served at `/delete-account.html`)

## Environment Variables
See `.env.example` (never commit real secrets):
- `NEXT_PUBLIC_API_BASE_URL`: Backend FastAPI URL. Defaults to `http://127.0.0.1:8000` **only** when `NODE_ENV !== 'production'`. In production builds, leaving it empty shows an honest API Configuration Notice instead of silently calling `localhost`.
- `NEXT_PUBLIC_DELETE_REQUEST_ENDPOINT`: Optional unauthenticated HTTPS deletion intake endpoint for `/delete-account` (empty by default; generates an honest verifiable draft when empty).

## Commands
```bash
npm install
npm run typecheck
npm run build
npm run start
```

## Routes Implemented (25 App Router routes)
- Public: `/`, `/catalog`, `/listings/[id]`, `/suppliers`, `/demands`, `/demands/[id]`, `/lanes/[code]`, `/about`, `/privacy`, `/terms`, `/support`, `/delete-account`
- Auth & Account: `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `/settings`
- Workspaces: `/farmer`, `/buyer`, `/fpo`, `/trade`, `/intelligence` (8 deterministic modules, no paid AI API), `/partners`, `/admin`

## Design & Accessibility
- Tokens: Forest Green `#135B45`, Mist White `#F5F7F2`, Ink `#122B25`, Harvest Gold `#D5A03A`, Analyst Dark `#102522` / `#B4E1C7`
- Multilingual readiness: `EN` / `HI` / `MR` / `AR` switcher with `dir="rtl"` toggle on `<html>` for Arabic
- Minimum 44px touch targets, non-color icon+text status badges, responsive from `360px` through desktop
- Independent facilitator model only: zero escrow, zero payment custody, zero fake buyer counters, zero unverified government badges
