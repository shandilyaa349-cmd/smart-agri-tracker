# Google Drive Release Pack Guide — Farmer-to-World

**Status:** **UPLOAD BLOCKED** — The Google Drive (`gdrive`) plugin is **not connected** in this remote environment. No files have been uploaded to Google Drive.

This guide defines the versioned folder structure and strict security rules for archiving Farmer-to-World release artifacts once the owner (Aman Shandilya) connects a private Google Drive folder or uploads manually.

---

## 1. Strict Security Rule — ZERO SECRETS IN DRIVE

> [!CAUTION]
> **NEVER upload any of the following to Google Drive (even a private folder):**
> - Android signing keystores (`*.jks`, `*.keystore`, `*.p12`, `*.pfx`)
> - Keystore passwords, key aliases with passwords, or `key.properties`
> - Service account JSON keys (Google Play Developer API, Firebase, cloud IAM)
> - `.env` files containing live `DATABASE_URL`, `JWT_SECRET`, SMTP/SMS keys, or tokens
> - Real user personal data (PII), unredacted production DB dumps, or private farmer ID documents
> - Local-test signing keys from `/home/antigravity/.android/`

Keep signing keys exclusively in a dedicated encrypted password manager / hardware-backed vault / offline encrypted backup (plus GitHub Encrypted Secrets for CI if authorized by the owner).

---

## 2. Recommended Versioned Folder Structure

```text
Farmer-to-World-Releases/                  (Private — Owner access only)
└── v0.1.0-alpha.1/
    ├── 01-android-artifacts/
    │   ├── <exact-apk-filename>.apk       (Local Test APK — clearly labeled NOT Play release)
    │   ├── <exact-aab-filename>.aab       (Signed AAB — note whether LOCAL TEST KEY or OWNER PLAY KEY!)
    │   ├── SHA256SUMS.txt
    │   └── manifest.json
    ├── 02-verification-logs/
    │   ├── backend-pytest-log.txt
    │   ├── mobile-checks-log.txt
    │   ├── aapt2-badging.txt
    │   ├── 16kb-alignment-check.txt
    │   ├── bundletool-validate.txt
    │   └── signature-verify.txt
    ├── 03-store-assets/
    │   ├── icon-512.png
    │   ├── icon-1024.png
    │   ├── adaptive-icon-foreground.png
    │   ├── adaptive-icon-background.png
    │   ├── feature-graphic.png
    │   ├── splash.png
    │   ├── store-listing.md
    │   └── phone-screenshots/             (PENDING REAL DEVICE CAPTURE)
    ├── 04-compliance-docs/
    │   ├── PLAY_STORE_CHECKLIST.md
    │   ├── ANDROID_BUILD_GUIDE.md
    │   ├── PLAY_CONSOLE_SETUP.md
    │   ├── DATA_SAFETY_WORKSHEET.md
    │   ├── RELEASE_TEST_REPORT.md
    │   ├── PRODUCTION_READINESS.md
    │   ├── RELEASE_NOTES.md
    │   ├── REVIEWER_INSTRUCTIONS.md
    │   ├── POLICY_AUDIT.md
    │   └── SKILL_MANIFEST.md
    └── 05-web-policy-bundle/
        └── (index.html, privacy.html, terms.html, support.html, delete-account.html, styles.css, app.js)
```

---

## 3. Exact Upload Checklist (When Owner Connects Private Drive or Uploads Manually)

1. Verify you are uploading into a **private** Drive folder (not "Anyone with the link").
2. Confirm **no secrets, keystores, `.env` files, or private user data** are included inside the upload bundle.
3. Re-verify `SHA256SUMS.txt` against the exact APK/AAB files before upload (matching values recorded in `RELEASE_TEST_REPORT.md`).
4. Confirm filename/label clearly states whether the `.aab` is signed with a **LOCAL TEST KEY (NOT for Play Store upload)** or the **OWNER PLAY UPLOAD KEY**.
5. Upload the 5 subfolders above from `/release-pack/v0.1.0-alpha.1/`, `/store-assets/`, `/apps/web/`, and root/docs markdown files.
6. After upload, record the Drive folder URL, uploader timestamp, and checksum verification status in your internal release log (do not paste sensitive credentials).
7. Keep historical version folders immutable — create a new folder (`v0.1.0-alpha.2/`, `v0.1.0-beta.1/`, `v1.0.0/`) for every new release candidate.

---

## 4. Current Upload Status

| Item | Status | Reason |
|------|--------|--------|
| Automated upload via `gdrive` plugin | **BLOCKED** | `gdrive` plugin is not connected in this conversation/VM. |
| Manual owner upload | **PENDING** | Awaiting owner action after reviewing local `/release-pack/v0.1.0-alpha.1/` artifacts. |
