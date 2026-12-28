# Skill Manifest — Farmer-to-World

**Last updated:** 2026-12-27 (read-only upstream check via `gh api`)  
**Status:** Reference only — **NOT INSTALLED** in this repository.

> Per the Farmer-to-World Blueprint (`§9`) and Master Prompt (`§4`), these five public GitHub engineering skills (plus one optional accessibility reference) were inspected **read-only** via `gh api` on 2026-12-27 to record exact upstream URLs, pinned commit SHAs, and licenses. **No installers were executed**, no global agent settings were changed, and no third-party skill files were copied into this repo.

## Selected Engineering Skills (Reference Only)

| # | Area | Skill Name | Upstream Repository / Folder | Repo HEAD SHA (checked 2026-12-27) | Skill Path Last-Commit SHA | License | Local Path | Install Status |
|---|------|------------|----------------------------|------------------------------------|----------------------------|---------|------------|----------------|
| 1 | Frontend UI/UX | `frontend-design` | https://github.com/anthropics/skills/tree/main/skills/frontend-design | `719bc4d770751e89b8937629f83a2f87bcdef070` | `41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f` | Apache-2.0 (`skills/frontend-design/LICENSE.txt`) | Not installed | **NOT INSTALLED (Reference only)** |
| 2 | React & Next.js Performance | `react-best-practices` | https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices | `18e8440f8e9eebe072fe1617bf19af957e942a97` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT (per repo `README.md`; no root `LICENSE` file detected by GitHub API) | Not installed | **NOT INSTALLED (Reference only)** |
| 3 | PostgreSQL Schema & Access | `supabase-postgres-best-practices` | https://github.com/supabase/agent-skills/tree/main/skills/supabase-postgres-best-practices | `c9be0e931b7930f7d02126d04774d904c381e7d7` | `1207767388a0ffb55f21fb4e6988fee96942431d` | MIT (GitHub SPDX `MIT`) | Not installed | **NOT INSTALLED (Reference only)** |
| 4 | Secure-by-Default API Design | `sharp-edges` | https://github.com/trailofbits/skills/tree/main/plugins/sharp-edges/skills/sharp-edges | `c8b882174a4a67ef0ff56ea9eb1f02fd62e764e5` | `123037ec8aed26f0d86327cc39137ee5043e5deb` | CC-BY-SA-4.0 (GitHub SPDX `CC-BY-SA-4.0`) | Not installed | **NOT INSTALLED (Reference only)** |
| 5 | Browser QA | `webapp-testing` | https://github.com/anthropics/skills/tree/main/skills/webapp-testing | `719bc4d770751e89b8937629f83a2f87bcdef070` | `b9e19e6f44773509fbdd7001d77ff41a49a486c1` | Apache-2.0 (`skills/webapp-testing/LICENSE.txt`) | Not installed | **NOT INSTALLED (Reference only)** |

## Optional References (Not Installed)

| Area | Reference | Upstream URL | Repo HEAD SHA | Skill Path Last-Commit SHA | License | Notes | Install Status |
|------|-----------|--------------|---------------|----------------------------|---------|-------|----------------|
| Accessibility Audit | `web-design-guidelines` | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines | `18e8440f8e9eebe072fe1617bf19af957e942a97` | `53b6e3ddf96b3fa83af97b1783ed805b582ad3a7` | MIT (per repo `README.md`) | Optional reference for WCAG / keyboard / focus audits. | **NOT INSTALLED (Reference only)** |
| AI Training / Inference | `unsloth` | https://github.com/unslothai/unsloth | Not pinned (not evaluated) | — | Review prior to use | Optional ML fine-tuning/inference toolkit — **not** a frontend or QA skill. Do not install or train without rights-cleared anonymized data, license review, and compute budget approval. Never train on private farmer documents or raw messages. | **NOT INSTALLED** |

## Verification Contents Observed (Read-Only Directory Listings)
- `anthropics/skills/skills/frontend-design`: `["LICENSE.txt","SKILL.md"]`
- `anthropics/skills/skills/webapp-testing`: `["LICENSE.txt","SKILL.md","examples","scripts"]`
- `vercel-labs/agent-skills/skills/react-best-practices`: `["README.md","REFERENCE.md","SKILL.md","metadata.json","rules"]` (metadata v1.0.0, January 2026)
- `vercel-labs/agent-skills/skills/web-design-guidelines`: `["SKILL.md","references"]`
- `supabase/agent-skills/skills/supabase-postgres-best-practices`: `["CHANGELOG.md","SKILL.md","references"]`
- `trailofbits/skills/plugins/sharp-edges/skills/sharp-edges`: `["SKILL.md","agents","assets","references"]`

## Pre-Installation Review Rules

Before installing any skill above into a project-local directory:
1. Pin the immutable commit SHA recorded above (never track floating `main`).
2. Read and archive each upstream `LICENSE` file and preserve attribution (note: `CC-BY-SA-4.0` carries share-alike terms if modified/redistributed; confirm `vercel-labs/agent-skills` root license text).
3. Review all bundled scripts (especially `webapp-testing/scripts` and `sharp-edges/assets`) manually; reject any script that accesses credentials, makes unsolicited network calls, or mutates global settings.
4. Engineering skills guide coding and review; they are **not** production app features and do **not** replace automated tests (`pytest`, TypeScript checks, unit tests, Playwright E2E, Android device tests, or security audits).
