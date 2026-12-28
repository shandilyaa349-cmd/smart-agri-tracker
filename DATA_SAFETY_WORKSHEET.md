# Google Play Data Safety Worksheet — Farmer-to-World

**Last Updated:** 2026-12-27  
**Status:** **SYNCED WITH `@mobile` (`#11`), `@backend` (`#12`), AND MERGED `aapt2`/`bundletool` MANIFEST (`#16`) — PENDING LIVE HTTPS & PLAY CONSOLE SUBMISSION**  
**Reference:** [Provide information for Google Play's Data safety section (`answer/10787469`)](https://support.google.com/googleplay/android-developer/answer/10787469) | [App account deletion requirements (`answer/13327111`)](https://support.google.com/googleplay/android-developer/answer/13327111)

> [!IMPORTANT]
> Do **NOT** copy this worksheet into Play Console until: (1) `@mobile` and `@android-build` finalize exact `AndroidManifest.xml` permissions and third-party dependency inventory, (2) `@backend` finalizes the exact SQLAlchemy DB schema, and (3) the live production backend runs strictly over **HTTPS/TLS**. Any mismatch between runtime network traffic/SDKs and Play Console answers triggers rejection.

---

## 1. High-Level App Answers

| Play Console Question | Planned Truthful Answer | Verification Status |
|-----------------------|-------------------------|---------------------|
| Does your app collect or share any of the required user data types? | **Yes** (collects account, marketplace UGC, and messaging data on the backend API) | Synced with `#11`, `#12`, `#16`, `#17` |
| Is all of the user data collected by your app encrypted in transit? | **Yes — ONLY when deployed behind HTTPS/TLS** (`usesCleartextTraffic=true` confirmed **absent** from merged manifest `#17`; release builds refuse `http://localhost` / private IPs) | **MANIFEST PASS (`#17`) — LIVE HTTPS PENDING** |
| Do you provide a way for users to request that their data is deleted? | **Yes** — both in-app (**Profile → Delete Account**, calling `DELETE /api/v1/auth/account`) and public web link (`https://[OWNER_DOMAIN]/delete-account.html`) | Local path verified; **live HTTPS URL BLOCKED** |
| Do you follow Google Play Families Policy? | **No** (18+ B2B agricultural marketplace) | Confirm in Console |
| Does your app contain ads? | **No** (zero ad SDKs verified in `package.json` `#11`) | **Verified (`#11`)** |
| Does your app use Google Play Billing / process payments? | **No** (free core marketplace; manual order records only, `is_escrow: false`) | Verified in architecture |

---

## 2. Android Permissions Inventory (Actual Merged Manifest!)

Source: `apps/mobile/app.config.ts` (`@mobile` #11) **AND** verified compiled APK/AAB (`aapt2 dump badging` & `bundletool dump manifest`, `@android-build` #16).

| # | Merged Permission | Source | Data Safety Impact |
|---|-------------------|--------|-------------------|
| 1 | `android.permission.INTERNET` | `app.config.ts` (declared) | Standard network transport to Farmer-to-World HTTPS API |
| 2 | `android.permission.ACCESS_NETWORK_STATE` | `app.config.ts` (declared) | Detects offline mode for local crop-lot draft sync |
| 3 | `android.permission.VIBRATE` | Expo default (transitive) | Haptic/vibration capability only; zero user data |
| 4 | `android.permission.USE_BIOMETRIC` | Transitive via `expo-secure-store` / `androidx.biometric` | Hardware keystore/biometric prompt support only; **zero biometric data collected or transmitted off-device** |
| 5 | `android.permission.USE_FINGERPRINT` | Transitive via `expo-secure-store` / `androidx.biometric` | Legacy Android biometric API support; **zero fingerprint data collected or transmitted off-device** |
| 6 | `com.farmertoworld.marketplace.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | AndroidX internal | App-internal broadcast receiver isolation only |

**Explicitly Blocked Invasive Permissions (`android.blockedPermissions`, 19 permissions — verified absent from merged manifest):**
`READ_CONTACTS`, `WRITE_CONTACTS`, `READ_SMS`, `RECEIVE_SMS`, `SEND_SMS`, `READ_CALL_LOG`, `WRITE_CALL_LOG`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO`, `CAMERA`, `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `ACCESS_WIFI_STATE`.

**Android Backup Setting:** `android.allowBackup: false` (prevents cloud backup extraction of local app storage).

---

## 3. Third-Party SDK / Dependency Inventory

Source: `@mobile` verified `apps/mobile/package.json` & lockfile (`apps/mobile/package-lock.json`) — **ZERO ad, analytics, crash-reporting, tracking, location, camera, or contacts SDKs.**

| Package | Version | Data Handling / Purpose |
|---------|---------|------------------------|
| `@ftw/ui-tokens` | `0.1.0` | Shared local design tokens (zero runtime deps) |
| `@ftw/api-client` | `0.1.0` | Shared TypeScript API client using global `fetch` + `AbortController` (zero runtime deps) |
| `expo` | `57.0.34` | Core Expo runtime |
| `react` / `react-native` | `19.2.3` / `0.86.3` | Core UI runtime |
| `expo-build-properties` | `57.0.24` | Build-time only (`compileSdk=36`, `targetSdk=36`, `minSdk=24`, `buildTools=36.0.0`, `useLegacyPackaging=false`) |
| `expo-secure-store` | `57.0.4` | Stores JWT `access_token` & `refresh_token` encrypted on-device via Android Keystore |
| `@react-native-async-storage/async-storage` | `2.2.0` | Stores offline crop lot drafts only (`ftw.offline.lot_drafts.v1`); **NO tokens** |
| `react-native-safe-area-context` | `5.7.0` | Layout safe-area insets only (no user data) |
| `expo-constants` | `57.0.25` | Reads build-time `app.config.ts` `extra` metadata only |
| `expo-splash-screen` | `57.0.12` | Splash screen display only |
| `expo-status-bar` | `57.0.1` | Status bar styling only |

*(Intentionally excluded: `expo-network`, `react-native-screens`, `reanimated`, `gesture-handler`, ad SDKs, Firebase/Sentry/analytics SDKs, location/camera/contacts/SMS/storage libraries.)*

---

## 4. Data Types Mapping (Synced with `@backend` Schema `#12` — 24 SQLAlchemy Tables)

> **Key Definitions (Google Play):**
> - **Collected:** Transmitted off the user's device to our backend server (local-only AsyncStorage drafts that haven't been synced stay on-device until synced).
> - **Shared:** Transferred to a *third party* (moderated public marketplace listings visible to authenticated/public marketplace users vs external ad/analytics vendors — verify exact Play Console phrasing before submission!). Zero data is sold and zero ad networks are integrated.

| Play Data Category | Data Type | Collected? | Shared with 3rd Parties? | Ephemeral? | Required or Optional? | Purpose(s) | Deletion Support | Exact Backend Source (`#12`) |
|--------------------|-----------|------------|--------------------------|------------|-----------------------|------------|------------------|------------------------------|
| **Personal info** | Name | Yes | No | No | Required | App functionality, Account management | In-app + Web (`DELETE /api/v1/auth/account` anonymizes PII) | `users.full_name` |
| **Personal info** | Email address | Yes | No | No | Required | App functionality, Account management, Security | Anonymized to `deleted+<id>@deleted.invalid` | `users.email` |
| **Personal info** | Phone number | Yes (if entered) | No | No | Optional | App functionality, Account management | Anonymized on account deletion | `users.phone` |
| **Personal info** | User IDs | Yes | No | No | Required | App functionality, Account management, Security | Account disabled & PII anonymized; internal ID retained for ledger integrity | `users.id` |
| **Personal info** | Other info (country code, org profile, role, farm profile) | Yes | No | No | Required (role) / Optional (org/farm details) | App functionality, Account management | Anonymized/removed per retention disclosure | `users.country_code`, `organizations`, `farms`, memberships |
| **Messages** | Other in-app messages | Yes | No *(participant-isolated; moderator access only on report)* | No | Optional (user-initiated) | App functionality, Fraud prevention/security | Disclose retained/anonymized records for dispute/safety | `conversations`, `messages` |
| **App activity** | Other user-generated content (crop lots, pooled contributions, listings, RFQs, quotes, manual orders, reports, blocks) | Yes | No *(only `moderation_status=approved` listings/RFQs appear publicly)* | No | Optional (user-initiated) | App functionality, Moderation/Safety | Ledger/order/audit rows retained for integrity/compliance | `crop_lots`, `pooled_lots`, `product_listings`, `rfqs`, `quotes`, `orders`, `reports`, `blocks` |
| **Files and docs** | Uploaded agricultural/trade files & metadata (PDF/JPEG/PNG/WEBP, ≤ 10 MB cap) | Yes (user-initiated upload) | No | No | Optional | App functionality | Scoped delete (`DELETE /api/v1/documents/{id}` removes DB row & disk/S3 object) | `document_records` (`unverified_user_upload`, SHA-256, Stage 3 `#67`, `#69`) |
| **Device / session metadata** | `user_agent` on refresh tokens | Yes (session security) | No | No | Required for session rotation/revocation | Fraud prevention, security, and compliance | Revoked on logout & account deletion | `refresh_tokens.user_agent` |
| **Location** | Precise / Approximate location | **No** *(no GPS permission; manual text country/region only)* | No | — | — | — | — | Manual fields only |
| **Financial info** | Payment / card / bank info | **No** *(manual order/settlement records only; `is_escrow: false`)* | No | — | — | — | — | Zero payment custody |
| **Contacts / SMS / Call logs / Health / Biometrics** | — | **No** | No | — | — | — | — | Blocked permissions; no camera/media SDKs |
| **Advertising ID / Crash / Analytics IDs** | — | **No** *(zero ad/analytics/crash SDKs in `package.json`)* | No | — | — | — | — | Verified in `@mobile` `#11`, `#68` |

---

## 5. Security & Retention Disclosures

- **Password Storage:** Stdlib `hashlib.scrypt` salted hash (never returned by API; zero broken native bcrypt/argon2 deps).
- **Optional TOTP MFA (`#67`, `#69`):** Pure stdlib RFC 6238; secrets encrypted at rest (HMAC-SHA256 CTR + tag) and returned once during setup (`mfa_enabled` flag on profile).
- **JWT Sessions:** Access + refresh tokens with **rotation and reuse-detection family revocation** (`refresh_tokens`).
- **Mobile Token Storage:** `expo-secure-store@57.0.4` (Android Keystore-backed); `android.allowBackup: false`.
- **Offline Draft & Locale Storage:** `@react-native-async-storage/async-storage@2.2.0` (`ftw.offline.lot_drafts.v1` drafts + `ftw.ui.locale.v1` UI language) — **never** tokens or passwords.
- **Account Deletion Behavior (`DELETE /api/v1/auth/account`):** Requires `confirm: "DELETE"` (plus optional password check). Anonymizes PII (`email` → `deleted+<id>@deleted.invalid`), disables the account, and revokes all refresh tokens. Immutable inventory ledger, order, and audit log rows are retained strictly for integrity, fraud prevention, and compliance — disclosed in `apps/web/privacy.html` and `apps/web/delete-account.html`.
- **Rate Limiting Note:** Hybrid Redis `INCR+EXPIRE` adapter implemented (`#67`); falls back to single-process in-memory sliding window when `REDIS_URL` is unset (no `redis-server` in VM — provision Redis before multi-replica production).
