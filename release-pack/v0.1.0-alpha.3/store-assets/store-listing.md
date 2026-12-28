# Google Play Store Listing Copy & Asset Inventory — Farmer-to-World

> **Status:** Draft copy & original brand assets prepared for pre-launch review.
> **Working Title Notice:** "Farmer-to-World" is a working title; replace placeholders (`[OWNER_*]`) before submitting to Google Play Console.
> **Zero Fake Claims Rule:** No fabricated buyer/order metrics, no escrow/payment custody claims, no government affiliation badges, and no invented device screenshots.

---

## 1. Store Listing Text (Verified Character Counts)

### App Title (`15 / 30` characters)

```text
Farmer-to-World
```

### Short Description (`71 / 80` characters)

```text
Connect farmers, FPOs & buyers with crop lots, RFQs, and direct quotes.
```

### Full Description (`2237 / 4000` characters)

```text
Farmer-to-World (working title) is a free core agricultural marketplace facilitator connecting farmers, Farmer Producer Organizations (FPOs), domestic buyers, and exporters.

BUILT FOR AGRICULTURAL TRADE
• Farmers: Publish structured crop lots with decimal quantities, explicit metric units, currency codes, and harvest/expiry dates. Save unpublished lot drafts offline when network coverage is limited and sync when back online.
• FPO Managers: Coordinate member contributions into pooled lots with recorded member consent and transactional quantity checks designed to prevent over-allocation of available stock.
• Buyers & Exporters: Search moderated agricultural listings or post structured Requests for Quotation (RFQs). Review rule-based match suggestions showing both match reasons and known limitations.
• Direct Quotes & Messaging: Exchange versioned quotes, accept offers to record manual order status updates, and communicate inside participant-isolated message threads.

TRUST, SAFETY & USER CONTROLS
• User-generated content (UGC) reporting for suspicious listings, RFQs, or messages, plus in-app user blocking and moderator review queues.
• In-app account deletion directly from Profile -> Delete Account, backed by a public web account deletion page.
• Minimal Android permissions: network access only for marketplace sync (no contacts, SMS, call logs, background location, or broad media scanning).
• No third-party advertising SDKs and no sale of personal data.

TRANSPARENT FACILITATOR MODEL
Farmer-to-World is software that helps agricultural participants discover opportunities and communicate. It is NOT a bank, payment processor, lender, or escrow service. We do not hold or transfer funds, issue government certifications, or guarantee buyers, sellers, produce quality, customs clearance, or export compliance. Contracts, inspections, logistics, and payments occur independently between trading parties.

INTENDED AUDIENCE
This app is designed for adult agricultural producers, FPO managers, buyers, and exporters (18+). Core marketplace features are free to use.

PRE-LAUNCH NOTE
Live backend availability depends on the operator's hosted HTTPS API configuration. Demo or reviewer accounts use synthetic data only.
```

---

## 2. Store Metadata & Owner Contact Placeholders

| Field | Value / Placeholder |
|---|---|
| **App Type** | App (not Game) |
| **Primary Category** | Business *(alternative consideration: Productivity — confirm final choice in Play Console)* |
| **Tags (suggested)** | Agriculture, Business, Marketplace, B2B Trade |
| **Free / Paid** | Free (no in-app purchases, no ads) |
| **Default Language** | English (`en-US` / `en-IN`) |
| **Developer Contact Email** | `[OWNER_EMAIL]` *(required by Play Console)* |
| **Developer Website (HTTPS)** | `[OWNER_WEBSITE_HTTPS]` *(host `/apps/web/`)* |
| **Developer Phone (optional)** | `[OWNER_PHONE_OPTIONAL]` |
| **Privacy Policy URL (HTTPS)** | `[OWNER_WEBSITE_HTTPS]/privacy.html` |
| **Terms of Service URL (HTTPS)** | `[OWNER_WEBSITE_HTTPS]/terms.html` |
| **Support URL (HTTPS)** | `[OWNER_WEBSITE_HTTPS]/support.html` |
| **Account Deletion URL (HTTPS)** | `[OWNER_WEBSITE_HTTPS]/delete-account.html` |

---

## 3. Policy Declarations (Honest Pre-Launch Answers)

### Content Rating Questionnaire (IARC)

Answer every Play Console IARC prompt honestly based on actual implemented app features:

- **App category in IARC:** Utility, Productivity, Communication, or Other *(business marketplace)*
- **Violence, gore, fear, sexuality, nudity, profanity, drugs, gambling:** **No** (strictly agricultural trade platform; prohibited by Terms of Service)
- **Does the app allow users to interact or exchange content with other users (UGC / messaging)?** **YES** — users create crop listings, buyer RFQs, quotes, and exchange participant-isolated in-app messages. *(Include UGC reporting, blocking, and moderator review queue details when prompted.)*
- **Does the app share the user's current physical location with other users?** **No** (no background/GPS location permission requested; region text in listings is manually entered)
- **Does the app allow users to purchase digital goods?** **No**
- **Is the app a web browser or search engine?** **No**

### Target Audience & Content

- **Target age group:** **18 and older** (adult farmers, FPO managers, domestic buyers, and exporters)
- **Appeals to children?** **No** (business-to-business agricultural marketplace; not directed at children under 13 or under 18)
- **Note:** Confirm Play Console's "Designed for Families" is **NOT** opted into.

### Ads Declaration

- **Does your app contain ads?** **No, my app does not contain ads.**
- No third-party ad SDKs or advertising ID collection are included.

### Financial Features Declaration

- **Financial features offered inside the app?** **My app doesn't provide any financial features.**
- **Explicit honesty note:** Farmer-to-World does **NOT** provide escrow, payment processing, digital wallets, remittances, lending, credit scoring, crypto, or custody of funds. Quotes and order records are manual status tracking records only; commercial payments happen outside the app directly between trading parties.

### Government Apps Declaration

- **Is this app affiliated with a government entity?** **No.**
- No government seals, statutory board logos, or endorsement badges are used.

---

## 4. Reviewer Test Account Instructions Template

> **Security Rule:** Do **NOT** commit real passwords, production tokens, or personal user data into Git. Enter actual restricted demo credentials **only** inside Play Console → App Access (and verify they point to a live HTTPS staging/production backend seeded with clearly labeled synthetic fixture data).

```text
App Access Mode: Some or all functionality is restricted (requires sign-in).

Environment: [OWNER_LIVE_HTTPS_API_URL] (seeded with synthetic demo data only; no real buyers or orders)

Test Account 1 — Farmer role:
  Email:    [REVIEWER_FARMER_EMAIL]
  Password: [REVIEWER_FARMER_PASSWORD_IN_PLAY_CONSOLE_ONLY]
  What to test:
    1. Open "My Crop" -> create a crop lot draft -> test offline draft save and sync.
    2. Open "Buyers" -> view matching buyer RFQs with deterministic match reasons & limitations.
    3. Open "Messages" -> view/send message in participant-isolated thread; test Report/Block options.
    4. Open "Profile" -> verify Privacy/Terms/Support links, Blocked Users, and in-app Delete Account flow
       (Note: deleting the reviewer account removes access; reset/re-seed before re-review if tested).

Test Account 2 — Buyer role:
  Email:    [REVIEWER_BUYER_EMAIL]
  Password: [REVIEWER_BUYER_PASSWORD_IN_PLAY_CONSOLE_ONLY]
  What to test:
    1. Open "Discover" -> search/filter moderated crop lots.
    2. Open "My Requests" -> post a sample RFQ.
    3. Open "Quotes" -> compare and review versioned quotes (manual order status only, no payment flow).
    4. Test Report listing / Report message / Block user UGC safety controls.

Test Account 3 — FPO Manager role:
  Email:    [REVIEWER_FPO_EMAIL]
  Password: [REVIEWER_FPO_PASSWORD_IN_PLAY_CONSOLE_ONLY]
  What to test:
    1. Open "Members" -> view member consent records.
    2. Open "Lots" -> inspect FPO pooled lot aggregation and anti-oversell ledger guard.
    3. Open "Orders" and "Ledger" -> verify manual status tracking only.

Note on financial/payment flows: None exist inside the app. No OTP/2FA blocks login on reviewer accounts.
```

---

## 5. Visual Assets Inventory (Generated & Verified)

All brand graphics are original vector artwork (stylized sprouting leaf + globe arcs in `#135B45` Forest Green, `#D5A03A` Harvest Gold, `#F5F7F2` Mist White). No copied logos, no government badges, no fabricated screenshots.

| File | Dimensions | Color Mode | Size (bytes) | Purpose |
|---|---:|---|---:|---|
| `icon-512.png` | `512 × 512` | `RGB` (no alpha) | 144,894 | Google Play Store high-res app icon |
| `icon-1024.png` | `1024 × 1024` | `RGB` (no alpha) | 440,036 | Master high-resolution app icon |
| `adaptive-icon-foreground.png` | `1024 × 1024` | `RGBA` (transparent bg) | 59,448 | Android Adaptive Icon foreground (content bbox `222,222..802,802` = **56.6%**, inside 66% safe zone) |
| `adaptive-icon-background.png` | `1024 × 1024` | `RGB` (no alpha) | 323,570 | Android Adaptive Icon background (`#135B45` gradient) |
| `splash.png` | `1284 × 2778` | `RGB` (no alpha) | 783,247 | Mobile splash screen (`#F5F7F2` Mist White + mark & wordmark) |
| `feature-graphic.png` | `1024 × 500` | `RGB` (no alpha) | 244,712 | Google Play feature graphic |
| `svg/*.svg` | Vector | SVG | — | Editable source files (`brand-mark.svg`, `brand-mark-on-dark.svg`, `icon-master.svg`, `adaptive-icon-foreground.svg`, `adaptive-icon-background.svg`, `splash.svg`, `feature-graphic.svg`) |
| `render_assets.py` | Script | Python | — | Reproducible Playwright + Pillow renderer |

---

## 6. Phone Screenshots — **PENDING REAL DEVICE CAPTURE**

> **Honesty notice:** Play Store screenshots MUST depict the actual functioning app running on a real Android device or emulator. **No fabricated or mockup screenshots are included in `/store-assets/`.**

Google Play requirements for phone screenshots:
- Format: PNG or JPEG (24-bit RGB, no alpha)
- Count: Minimum **2**, recommended **4–8** screenshots
- Dimensions: Each side between `320 px` and `3840 px`; aspect ratio max `2:1` (recommended **`1080 × 2400`** or **`1080 × 1920`** portrait `9:16` / `9:20`)

Required screens to capture once the app is running against the live/staging API (**PENDING REAL DEVICE CAPTURE**):

1. `[ ]` **Role Selection / Sign In** — clean onboarding showing Farmer / Buyer / FPO roles (no fake claims)
2. `[ ]` **Farmer Home & My Crop** — creating/editing a crop lot with metric units & offline draft indicator
3. `[ ]` **Buyer Discover** — searching/filtering moderated crop listings
4. `[ ]` **Buyer RFQ & Match View** — deterministic rule-based match showing reasons & limitations
5. `[ ]` **FPO Pooled Lots & Ledger** — member consent checks & anti-oversell quantity ledger
6. `[ ]` **Quotes & Messaging** — versioned quote screen + participant-isolated thread with Report/Block menu
7. `[ ]` **Profile & Safety** — Privacy/Terms/Support links, Blocked Users, and in-app Delete Account action
