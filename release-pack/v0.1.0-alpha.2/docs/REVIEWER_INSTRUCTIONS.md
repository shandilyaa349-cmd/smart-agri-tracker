# Google Play Reviewer Instructions — Farmer-to-World

**Target Track:** Internal Testing → Closed Testing → Production  
**Last Updated:** 2026-12-27  
**Status:** **TEMPLATE — PENDING LIVE HTTPS BACKEND & OWNER-PROVISIONED CREDENTIALS**

> [!IMPORTANT]
> Do **NOT** paste real reviewer passwords into this public/tracked Git repository! Store active reviewer credentials **exclusively** inside Google Play Console under **App content → App access**.

---

## 1. Prerequisites Before Submitting Reviewer Access

Google Play reviewers must be able to test **every** login-gated flow without running a local server, VPN, SMS OTP, or private hardware:
1. Deploy the FastAPI backend (`backend/`) and PostgreSQL 16 database behind a stable public **HTTPS** domain (e.g., `https://api.<owner-domain>`).
2. Configure the release mobile app build with `EXPO_PUBLIC_API_BASE_URL` pointing to that HTTPS domain (release builds refuse `http://localhost` or private LAN IPs).
3. Provision **restricted, non-admin** reviewer accounts isolated with clearly labeled synthetic/test fixture data (zero real user PII, zero real buyer contact info).
4. Ensure **no SMS OTP / paid MFA** blocks login for the reviewer accounts.
5. Verify all accounts can sign in cleanly, create/edit test records, report/block content, and test **Delete Account** safely — **or** instruct reviewers to register a fresh disposable account before testing permanent account deletion so the main reviewer accounts stay intact for subsequent reviews!

---

## 2. Copy-Paste Template for Play Console (`App content → App access`)

> Select: **"All or some functionality is restricted"** → Add instructions below (fill placeholders **only in Play Console**, never in Git):

```text
App Overview:
Farmer-to-World (working title) is a B2B agricultural marketplace connecting
farmers, Farmer Producer Organizations (FPOs), and buyers. Core marketplace
actions require signing in with a role-specific account. No SMS OTP or
payment is required.

Important Note on "Matches":
The "Matches" feature deterministically matches crop supply lots with
agricultural buyer purchase requests (RFQs). This is NOT a dating, social,
or romantic matchmaking app.

Important Note on Payments:
No in-app payments, escrow, lending, or wallet transfers exist. Order status
updates are manual trade records only.

Restricted Reviewer Accounts (Synthetic Fixture Data Only — Non-Admin):

1. Farmer Account
   Email: [REVIEWER_FARMER_EMAIL]
   Password: [REVIEWER_FARMER_PASSWORD]
   What to test:
   - Sign in -> land on Farmer tabs (Home, My Crop, Buyers, Messages, Profile)
   - Create/edit a crop lot (also supports offline draft persistence)
   - Browse buyer RFQs and view deterministic match explanations
   - Open Messages -> send a message, test Report & Block user controls
   - Profile -> view Privacy Policy, Terms, Support, Blocked Users, Delete Account

2. Buyer Account
   Email: [REVIEWER_BUYER_EMAIL]
   Password: [REVIEWER_BUYER_PASSWORD]
   What to test:
   - Sign in -> land on Buyer tabs (Discover, My Requests, Quotes, Messages, Profile)
   - Search moderated crop listings
   - Post a sample RFQ (purchase requirement)
   - Review quotes and accept/reject a quote
   - Test Report listing / Report message / Block user controls

3. FPO Manager Account
   Email: [REVIEWER_FPO_EMAIL]
   Password: [REVIEWER_FPO_PASSWORD]
   What to test:
   - Sign in -> land on FPO tabs (Members, Lots, Orders, Messages, Ledger)
   - View member lot pooling with explicit consent checks (anti-oversell)
   - View manual order records and member ledger

Testing Account Deletion Without Breaking Shared Reviewer Logins:
To verify account deletion (Data safety policy), please tap "Sign up" to
create a disposable test account, then navigate to Profile -> Delete Account
and confirm deletion. Deletion is immediate and anonymizes the user record.

Public Web Account Deletion Link:
https://[OWNER_WEBSITE_DOMAIN]/delete-account.html

Support Contact:
[OWNER_SUPPORT_EMAIL]
```

---

## 3. Exact Seed Script Accounts (Local Dev Reference Only)

`backend/scripts/seed_dev.py` creates clearly labeled `[SYNTHETIC]` Maharashtra G9 Cavendish → UAE fixture accounts strictly for **local dev/test** (guarded so it refuses to run when `APP_ENV=production` unless `ALLOW_PRODUCTION_SEED=I_UNDERSTAND_SYNTHETIC_DATA` is explicitly set). Emails use RFC 2606 `@example.com` (switched from `.invalid` because `pydantic.EmailStr` / `email-validator` rejects `.invalid`):
- `reviewer.farmer@example.com` (Farmer)
- `reviewer.fpo@example.com` (FPO Manager)
- `reviewer.buyer@example.com` (Buyer)
- `reviewer.moderator@example.com` (Moderator — **do NOT give moderator/admin credentials to external testers!**)
- `reviewer.admin@example.com` (Admin — **do NOT give admin credentials to external testers!**)
- Plus additional synthetic pooling members: `demo.farmer2@example.com`–`demo.farmer4@example.com`.

Password is read from `SEED_REVIEWER_PASSWORD` env var (or script local dev default — never reuse in staging/production!). Before configuring Play Console review access against a hosted staging/review backend, the owner must create dedicated **strong-password, non-admin** reviewer accounts on the hosted environment — **never commit live passwords into Git.**

---

## 4. Common Review Rejection Triggers to Pre-Check

- Reviewer hits an API Configuration Notice or network error because the hosted backend is asleep/down or `EXPO_PUBLIC_API_BASE_URL` wasn't baked into the AAB.
- Reviewer cannot locate **Report** or **Block** buttons in 1:1 messages or crop listings.
- Reviewer cannot find **in-app Delete Account** under Profile.
- Reviewer account gets deleted by an earlier review cycle and the next reviewer fails to log in (always re-verify credentials before every submission!).
- Reviewer sees placeholder text like `[OWNER_EMAIL]` or dead links for Privacy Policy / Delete Account URL.
