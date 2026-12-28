# Pilot Operations Playbook — Maharashtra → UAE G9 Cavendish Banana

**Last Updated:** 2026-12-27  
**Status:** **ILLUSTRATIVE OPERATING SOP ONLY — NO CONFIRMED FARMERS, FPOs, EXPORTERS, BUYERS, OR DEALS EXIST YET.**

> Per `FARMER_TO_WORLD_BLUEPRINT.md` (`§3`, `§10`), this playbook outlines a disciplined **single-lane pilot** to validate real trade workflows before expanding to additional crops or countries. Do **not** represent illustrative fixture data (`4 × 5 mt = 20 mt G9 Cavendish`) as real supply or real buyer demand.

---

## 1. Phase 0 Discovery Targets (Pre-Software Pilot Validation)

Before onboarding real trade volume, conduct documented interviews and obtain written opt-in from:
- **10 individual farmers** (confirm crop calendar, grade expectations, harvest windows, smartphone connectivity, language needs: Marathi/Hindi/English).
- **2 existing FPOs / collection hubs** (confirm legal registration, packhouse/cold-chain access, weighing/grading process, consent process, reconciliation rules).
- **2 licensed exporters** (verify actual APEDA RCMC & DGFT IEC status independently — never assume government badges!).
- **5 potential UAE buyers / importers** (confirm genuine purchase specs, carton grades, delivery windows, payment terms, and sample requirements).

**Pilot Success Target:** Complete **1 legitimate, documented pilot shipment** end-to-end before adding a second crop (e.g., non-perishable rice) or second destination country.

## 2. Illustrative Lane Workflow (G9 Cavendish Banana, 20 mt Example)

1. **Farmer Lot Registration:** Four consenting farmers each log a **5 mt** G9 Cavendish lot with harvest window, expected grade, origin region (Maharashtra), packaging spec, and asking price/unit. Drafts can be saved offline in the Android app and synced once connected.
2. **FPO Consent & Pooling:** FPO manager checks member identity, physical weight, and grade compatibility, records collection & inspection evidence (`/api/v1/collections`, `/api/v1/inspections`), and pools the four lots (`4 × 5 mt = 20 mt`) only with explicit farmer consent (`consent_given: true`). No silent mixing of incompatible grades; DB locks prevent double-counting.
3. **Buyer Requirement (RFQ):** UAE importer posts a 20 mt G9 Cavendish RFQ with destination, carton grade, delivery window, Incoterm preference, and expiry date.
4. **Deterministic Matching & Quote Review:** Rule-based matcher ranks eligible supply and explains match reasons, missing info, and limitations. Exporter submits a versioned written quote; buyer may request a sample (`/api/v1/samples`).
5. **Explicit Acceptance & Shortage Handling:** Buyer explicitly accepts the quote → single manual order record (`is_escrow: false`). If one 5 mt lot fails inspection, **recalculate supply and price transparently** (e.g., 15 mt + shortfall notice) rather than hiding the shortage.
6. **Documents & Manual Shipment Milestones:** Exporter uploads/registers checklist metadata (commercial invoice, packing list, phytosanitary/certificate of origin as required for UAE — confirm live official rules per shipment; app marks uploads `unverified_user_upload`). Manual shipment milestones (`is_verified_live: false`) track dispatch → arrival → delivery.
7. **Transparent Member Reconciliation:** Record final accepted weight per farmer, agreed farmer rate, **only disclosed agreed deductions**, and net amount due (`/api/v1/orders/{id}/settlements`). Clearly distinguish *recorded payment status* from *verified bank transfer*.

## 3. Compliance & Safety Guardrails During Pilot
- **No inventory ownership / no payment custody / no price guarantee** until legally structured and partnered with authorized payment providers.
- **No exporter-of-record misrepresentation:** Individual farmers sell via an authorized exporter / FPO structure where cross-border rules require it.
- **No scraping / spam outreach:** Only contact opted-in participants; honor opt-outs immediately.
- **UGC Moderation SLA:** Assign a named pilot moderator reviewing `/admin` reports, listings, RFQs, and disputes daily during active pilot hours.
- **Local Language Support:** Provide human-assisted onboarding in Marathi/Hindi alongside English UI; never auto-publish a voice/AI-assisted draft without farmer review.

## 4. Pilot Metrics to Track (Publish Only After Real Activity)
Active verified lots, valid consented RFQs, match rate inside harvest window, quotes per eligible RFQ, order fulfillment & rejection rate, median farmer net realization vs local mandi baseline, time to confirmed settlement, repeat buyer rate, and disputes/complaints.
