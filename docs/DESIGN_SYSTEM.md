# Design System — Farmer-to-World

**Last Updated:** 2026-12-27  
**Token Package:** `/packages/ui-tokens/` (`@ftw/ui-tokens@0.1.0`, zero runtime deps)  
**Identity Principle:** Original calm, editorial agricultural B2B aesthetic — **no imitation** of Alibaba, IndiaMART, Amul, or AGROVERSE AI branding.

---

## 1. Color Palette & Verified Contrast

| Token | Hex | Role | Verified Contrast Notes (from `@web-policy-assets` `#10`) |
|-------|-----|------|--------------------------------------------------------|
| **Forest Green** | `#135B45` | Primary brand surface, primary buttons, headers | `#F5F7F2` on `#135B45` = **7.46:1** (WCAG AAA) |
| **Mist White** | `#F5F7F2` | Light canvas background | `#122B25` on `#F5F7F2` = **13.93:1** (WCAG AAA) |
| **Ink** | `#122B25` | Primary body text & headings on light mode | `#122B25` on `#D5A03A` = **6.38:1** (WCAG AA/AAA) |
| **Harvest Gold** | `#D5A03A` | Accent band, highlights (never gold text on white!) | Use dark `#7A5207` on `#F5F7F2` (**6.41:1**) or `#F0C86E` on `#135B45` (**5.05:1**) |
| **Analyst Dark BG** | `#102522` | Optional dark mode background for analyst/admin | Pairs with Mint text |
| **Analyst Mint** | `#B4E1C7` | Primary accent / readable highlight on `#102522` | High contrast dark-mode foreground |

> **Accessibility rule:** Never render Harvest Gold (`#D5A03A`) body text directly on Mist White (`#F5F7F2`). Always pair status colors with both an **icon** and **readable text label** (never color alone).

## 2. Brand Mark & Store Graphics (`/store-assets/`)

- **Original mark:** Stylized sprouting leaf intersecting clean globe arcs in `#135B45` / `#D5A03A` / `#F5F7F2` (`store-assets/svg/`).
- **Verified raster renders (PIL-checked `#10`, `#13`):**
  - `icon-512.png`: `512×512`, `RGB`, no alpha (`144,894` bytes)
  - `icon-1024.png`: `1024×1024`, `RGB`, no alpha (`440,036` bytes)
  - `adaptive-icon-foreground.png`: `1024×1024`, `RGBA`, content bbox `(222,222,802,802)` = `56.6%×56.6%` (within 66% safe zone)
  - `adaptive-icon-background.png`: `1024×1024`, `RGB`, no alpha (`323,570` bytes)
  - `splash.png`: `1284×2778`, `RGB`, no alpha (`783,247` bytes)
  - `feature-graphic.png`: `1024×500`, `RGB`, no alpha (`244,712` bytes)
- **Prohibited imagery:** No fake government seals, no Trade Assurance / escrow badges, no fabricated user avatars or copied stock trademarks.

## 3. Typography & Localization Readiness

- **English UI:** Clean sans-serif (`Inter` / system sans stack).
- **Regional / Global Readiness:** Ready for Devanagari (Hindi `HI`, Marathi `MR`) and Arabic (`AR` with `dir="rtl"` document toggle in Next.js web app). English is the default verified language; translated copy awaits native speaker/legal review.
- **Scale:** Editorial hierarchy, legible `15–16px` minimum body text, `tabular-nums` for decimal crop quantities and currencies.

## 4. Layout, Touch Targets & Required UI States

- **Touch targets:** Minimum **44×44 px** tap area across both mobile and responsive web controls.
- **Breakpoints:** Mobile `360px` / `390px` (zero horizontal overflow: `scrollWidth <= innerWidth`) through tablet and desktop (`1280px+`).
- **Navigation patterns:**
  - **Mobile tabs:** Farmer (`Home`, `My Crop`, `Buyers`, `Messages`, `Profile`), Buyer (`Discover`, `My Requests`, `Quotes`, `Messages`, `Profile`), FPO (`Members`, `Lots`, `Orders`, `Messages`, `Ledger`).
  - **Web:** Searchable top bar + role-aware workspace sidebar (collapsing cleanly into a responsive mobile drawer).
- **Mandatory screen states:** Loading, Empty (never filled with fake live records!), Validation Error, API/Network Error, Offline Draft Mode (mobile), Permission Denied, and Success confirmation.
- **Accessibility:** Keyboard navigation, visible focus rings, skip links on web, semantic single `<h1>` per page, explicit `<label>` associations, `alt` text on images.
