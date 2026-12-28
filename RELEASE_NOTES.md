# Release Notes — Farmer-to-World

**Version:** `0.1.0-alpha.1` (`versionName: 0.1.0`, `versionCode: 1`)  
**Release Stage:** Pre-alpha / Internal Local Build Candidate (NOT published to Google Play)  
**Last Updated:** 2026-12-27

---

## Play Console "What's new" (≤ 500 characters)

*(Exact char count verified via Python `len()` — **446 characters** including spaces/newlines/punctuation.)*

```text
Initial alpha release of Farmer-to-World (working title) for internal testing.
• Role-based workspaces for Farmers, Buyers, and FPO Managers.
• Create crop lots with offline draft saving and sync retry.
• Post buyer RFQs and view deterministic crop-to-RFQ matches.
• Versioned quotes, manual order records, and participant-only messaging.
• In-app UGC reporting, user blocking, and account deletion.
Note: Test build only — no payments or escrow.
```

> Character check note: Drafted to stay comfortably under Google Play's 500-character "What's new" limit. Will re-verify exact count before final sign-off.

---

## Detailed Release Notes — `v0.1.0-alpha.1`

### Summary
First end-to-end engineering milestone for **Farmer-to-World** (working title; trademark clearance pending), a brand-new, independent agriculture-only B2B marketplace repository separate from AGROVERSE AI. Core registration, listing, search, RFQ, matching, quoting, messaging, and moderation workflows operate **without** paid AI APIs, SMS OTP, or payment custody.

### Included Features (Pending Final Verification Sync)
- **Authentication & Accounts:** Register, login, refresh token rotation, logout, role selection (Farmer / Buyer / FPO Manager / Exporter), and in-app permanent account deletion (`DELETE /api/v1/auth/account`).
- **Farmer Workspace:** Crop lot creation/editing, harvest/expiry tracking, **offline draft persistence** with sync queue and retry, buyer RFQ browsing, deterministic match view, messages, profile/policy links, blocked users, and Delete Account.
- **Buyer Workspace:** Moderated listing discovery and search, RFQ posting, deterministic matching, versioned quote comparison and atomic acceptance (anti-oversell), messages, profile.
- **FPO Workspace:** Member lot aggregation/pooling with explicit consent checks and transactional anti-oversell ledger, manual order status records, messages.
- **UGC Safety & Compliance:** In-app report (listings/messages/users) and user block controls wired to backend moderation queues; manual order records explicitly marked non-escrow (`is_escrow: false`); user-uploaded documents explicitly labeled unverified.
- **Public Compliance Site & Brand Assets:** Responsive static HTML/CSS/JS site under `/apps/web/` (Overview, Privacy Policy, Terms of Service, Support, Account Deletion) and original vector/raster store graphics under `/store-assets/`.

### Known Limitations & Honest Status Disclosures
- **Pre-alpha / Not Live:** Backend API and PostgreSQL 16 database are **not** deployed to a public HTTPS host yet; static policy web pages are **not** hosted on HTTPS yet. Build ran with `EXPO_PUBLIC_API_BASE_URL` unset (shows honest API Configuration Notice instead of `localhost`).
- **Database Tested Locally:** **SQLite 3 ONLY** (`10/10` pytest pass, Alembic roundtrip pass, Postgres DDL compiled `24/24` tables). Live **PostgreSQL 16** integration tests are **NOT RUN** in this VM.
- **Signing Key:** Local `.aab` (`47,684,163` bytes) uses an outside-repo **local test upload key** — **NOT** the owner's Google Play upload key.
- **Merged Permissions Disclosure:** 6 merged permissions (`INTERNET`, `ACCESS_NETWORK_STATE`, transitive `VIBRATE`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`). Zero biometric data collected; 19 invasive permissions explicitly blocked.
- **Hardware / Emulator Testing:** Physical low-end Android device testing and 16 KB emulator runtime testing are **NOT RUN / PENDING** hardware/emulator access.
- **No Payments / Escrow / Govt Badges:** All trade/settlement records are manual only (`is_escrow: false`). No payment custody, escrow, guaranteed procurement, or government certifications exist.
- **Pending Features:** Binary document/photo uploads (metadata only today), multi-replica Redis/gateway rate limiting, double-opt-in org member invites.
- **Screenshots Pending:** Google Play phone screenshots must be captured from a running device/emulator before store submission.
- **Google Drive Pack:** Automated upload is **BLOCKED** (`gdrive` plugin not connected).
- **Exact Git Commit / Artifact Hashes / Test Counts:** Base commit `f19c1de4ad0107e74589c3050e7987f9f3c2e7bd`; full hashes and command logs are in `RELEASE_TEST_REPORT.md` and `release-pack/v0.1.0-alpha.1/SHA256SUMS`.
