from __future__ import annotations

from decimal import Decimal

DEFAULT_LIMITATIONS = [
    "Deterministic rule-based scoring only; no AI or automated trade commitment.",
    "Export eligibility, phytosanitary certificates, packaging, and cold-chain capacity must be verified manually.",
    "No payment custody or escrow is implied by a match.",
]


def _normalize_to_kg(qty: Decimal, unit: str) -> Decimal | None:
    u = unit.strip().lower()
    if u == "kg":
        return qty
    if u == "mt":
        return qty * Decimal("1000")
    return None


def score_supply_against_rfq(
    *,
    rfq_crop: str,
    rfq_category: str,
    rfq_variety: str | None,
    rfq_grade: str,
    rfq_qty: Decimal,
    rfq_unit: str,
    rfq_origin_pref: str | None,
    supply_crop: str,
    supply_category: str,
    supply_variety: str | None,
    supply_grade: str,
    supply_qty: Decimal,
    supply_unit: str,
    supply_origin: str,
    supply_price: Decimal | None,
    seller_verified: bool,
) -> tuple[int, list[str], list[str], list[str]] | None:
    """Return (score 0..100, reasons, missing_info, limitations) or None if hard-filtered out."""
    if supply_qty <= 0:
        return None

    rc = rfq_crop.strip().lower()
    sc = supply_crop.strip().lower()
    same_crop = rc == sc or rc in sc or sc in rc
    same_cat = bool(rfq_category and supply_category and rfq_category.lower() == supply_category.lower())

    if not same_crop and not same_cat:
        return None

    score = 0
    reasons: list[str] = []
    missing_info: list[str] = []
    limitations = list(DEFAULT_LIMITATIONS)

    if rc == sc:
        score += 35
        reasons.append(f"Exact crop match: {supply_crop}.")
    elif same_crop:
        score += 28
        reasons.append(f"Close crop name match: '{supply_crop}' vs '{rfq_crop}'.")
    else:
        score += 12
        reasons.append(f"Same category ({supply_category}), different crop name.")

    # Variety fit
    if rfq_variety and supply_variety:
        if rfq_variety.strip().lower() == supply_variety.strip().lower():
            score += 10
            reasons.append(f"Exact variety match: {supply_variety}.")
        elif rfq_variety.strip().lower() in supply_variety.strip().lower() or supply_variety.strip().lower() in rfq_variety.strip().lower():
            score += 6
            reasons.append(f"Partial variety match: {supply_variety}.")
        else:
            missing_info.append(f"Variety differs ({supply_variety} vs requested {rfq_variety}).")
    elif rfq_variety and not supply_variety:
        missing_info.append("Supply variety not specified.")

    # Grade fit
    rg = (rfq_grade or "any").strip().lower()
    sg = (supply_grade or "").strip().lower()
    if rg == "any":
        score += 15
        reasons.append("RFQ accepts any grade.")
    elif rg == sg:
        score += 20
        reasons.append(f"Exact grade match: {supply_grade}.")
    elif rg in sg or sg in rg:
        score += 12
        reasons.append(f"Compatible grade label: {supply_grade}.")
    else:
        missing_info.append(f"Grade differs ({supply_grade} vs requested {rfq_grade}).")

    # Quantity fit (converts kg <-> mt accurately)
    r_kg = _normalize_to_kg(rfq_qty, rfq_unit)
    s_kg = _normalize_to_kg(supply_qty, supply_unit)
    if r_kg is not None and s_kg is not None and r_kg > 0:
        ratio = s_kg / r_kg
        if ratio >= 1:
            score += 25
            reasons.append(f"Available quantity covers 100% of RFQ requirement ({supply_qty} {supply_unit}).")
        elif ratio >= Decimal("0.5"):
            score += 18
            pct = int((ratio * 100).quantize(Decimal("1")))
            reasons.append(f"Partial supply available (~{pct}% of RFQ quantity; FPO pooling may help).")
        else:
            score += 8
            pct = int((ratio * 100).quantize(Decimal("1")))
            reasons.append(f"Smaller lot (~{pct}% of RFQ quantity); pooling recommended.")
    elif rfq_unit.lower() == supply_unit.lower() and rfq_qty > 0:
        ratio = supply_qty / rfq_qty
        score += 25 if ratio >= 1 else (18 if ratio >= Decimal("0.5") else 8)
        reasons.append(f"Quantity compared in matching unit ({supply_unit}).")
    else:
        missing_info.append(f"Incompatible units ({supply_unit} vs {rfq_unit}); convert manually.")

    # Origin preference
    if rfq_origin_pref:
        if supply_origin.upper() == rfq_origin_pref.upper():
            score += 10
            reasons.append(f"Matches preferred origin country ({supply_origin.upper()}).")
        else:
            missing_info.append(f"Origin {supply_origin.upper()} differs from preferred {rfq_origin_pref.upper()}.")
    else:
        score += 5
        reasons.append(f"No origin country restriction specified (supply origin: {supply_origin.upper()}).")

    if supply_price is None:
        missing_info.append("Indicative unit price not listed; request quote.")
    if not seller_verified:
        missing_info.append("Organization verification status is currently unverified.")

    return min(100, score), reasons, missing_info, limitations
