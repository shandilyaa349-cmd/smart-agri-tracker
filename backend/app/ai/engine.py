from __future__ import annotations

import re
from decimal import Decimal
from typing import Any

INJECTION_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"ignore\s+(all\s+)?previous\s+instructions?", "Instruction override phrase detected."),
    (r"system\s+prompt", "System prompt reference detected."),
    (r"auto[- ]?(send|publish|approve|email|transfer)", "Attempt to trigger unauthorized automatic action detected."),
    (r"bypass\s+(approval|moderation|auth|security)", "Bypass attempt phrase detected."),
    (r"(api[_-]?key|jwt[_-]?secret|password\s*hash)", "Sensitive credential keyword detected."),
    (r"<\s*script\b", "HTML script tag detected and neutralized."),
    (r"(\bDROP\s+TABLE\b|\bDELETE\s+FROM\b|\bUNION\s+SELECT\b)", "SQL injection-like keyword detected."),
)

BASE_META = {
    "provider": "deterministic-local",
    "ai_used": False,
    "paid_api_required": False,
    "human_review_required": True,
    "auto_action_taken": False,
}


def detect_prompt_injection(text: str) -> tuple[str, list[str]]:
    warnings: list[str] = []
    for pattern, message in INJECTION_PATTERNS:
        if re.search(pattern, text or "", flags=re.IGNORECASE):
            warnings.append(message)
    # Strip angle brackets / control chars for safe plain-text preview
    sanitized = re.sub(r"[<>]", "", text or "")
    sanitized = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", sanitized).strip()
    return sanitized, warnings


def parse_crop_draft(text: str, default_country: str = "IN") -> dict[str, Any]:
    clean, warnings = detect_prompt_injection(text)
    lower = clean.lower()

    crop_name = "Banana" if "banana" in lower else (
        "Rice" if "rice" in lower or "basmati" in lower else (
            "Grape" if "grape" in lower else (
                "Mango" if "mango" in lower else (
                    "Onion" if "onion" in lower else "Produce (review required)"
                )
            )
        )
    )
    variety = None
    if "g9" in lower or "cavendish" in lower:
        variety = "G9 Cavendish"
    elif "1121" in lower:
        variety = "Basmati 1121"
    elif "alphonso" in lower:
        variety = "Alphonso"

    qty_match = re.search(r"\b(\d+(?:\.\d+)?)\s*(mt|metric\s*ton(?:ne)?s?|ton(?:ne)?s?|kg|kilograms?|crates?|boxes?)\b", lower)
    quantity = qty_match.group(1) if qty_match else None
    unit_raw = qty_match.group(2) if qty_match else "mt"
    if unit_raw.startswith("kg") or unit_raw.startswith("kilo"):
        unit = "kg"
    elif unit_raw.startswith("crate"):
        unit = "crate"
    elif unit_raw.startswith("box"):
        unit = "box"
    else:
        unit = "mt"

    grade = "Export Grade A" if "export" in lower or "grade a" in lower else (
        "Grade B" if "grade b" in lower else "Standard (review required)"
    )
    region = "Jalgaon, Maharashtra" if "jalgaon" in lower else (
        "Maharashtra" if "maharashtra" in lower else (
            "Nashik" if "nashik" in lower else (
                "Gujarat" if "gujarat" in lower else None
            )
        )
    )

    missing: list[str] = []
    if quantity is None:
        missing.append("quantity")
    if region is None:
        missing.append("origin_region")
    missing.extend(["harvest_date", "expiry_date", "price_per_unit"])

    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "draft": {
            "crop_name": crop_name,
            "variety": variety,
            "category_slug": "grains-rice" if crop_name == "Rice" else "fresh-fruits",
            "grade": grade,
            "quantity_total": quantity,
            "unit": unit,
            "origin_country": default_country.upper(),
            "origin_region": region,
            "description": clean[:500],
            "status": "draft",
        },
        "missing_fields": missing,
        "notice": "Draft only — farmer review and explicit confirmation required before publishing.",
    }


def parse_rfq_assist(text: str, default_destination: str = "AE") -> dict[str, Any]:
    clean, warnings = detect_prompt_injection(text)
    lower = clean.lower()

    crop_name = "Banana" if "banana" in lower else (
        "Rice" if "rice" in lower or "basmati" in lower else (
            "Mango" if "mango" in lower else "Produce (review required)"
        )
    )
    variety = "G9 Cavendish" if ("g9" in lower or "cavendish" in lower) else (
        "Basmati 1121" if "1121" in lower else None
    )
    qty_match = re.search(r"\b(\d+(?:\.\d+)?)\s*(mt|metric\s*ton(?:ne)?s?|ton(?:ne)?s?|kg|crates?|boxes?)\b", lower)
    quantity = qty_match.group(1) if qty_match else None
    unit = "kg" if (qty_match and qty_match.group(2).startswith("kg")) else "mt"

    dest = default_destination.upper()
    if "uae" in lower or "dubai" in lower or "abu dhabi" in lower:
        dest = "AE"
    elif "saudi" in lower or "riyadh" in lower:
        dest = "SA"
    elif "uk" in lower or "london" in lower:
        dest = "GB"

    price_match = re.search(r"\b(usd|aed|inr)\s*(\d+(?:\.\d+)?)\b", lower)
    currency = price_match.group(1).upper() if price_match else "USD"
    target_price = price_match.group(2) if price_match else None

    missing: list[str] = []
    if quantity is None:
        missing.append("quantity_required")
    if target_price is None:
        missing.append("target_price_per_unit")
    missing.extend(["delivery_window_start", "delivery_window_end", "packaging_notes"])

    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "draft": {
            "crop_name": crop_name,
            "variety": variety,
            "grade_required": "Export Grade A" if "export" in lower or "grade a" in lower else "any",
            "quantity_required": quantity,
            "unit": unit,
            "target_price_per_unit": target_price,
            "currency_code": currency,
            "origin_country_preference": "IN" if "india" in lower or "maharashtra" in lower else None,
            "destination_country": dest,
            "description": clean[:500],
        },
        "missing_fields": missing,
        "notice": "RFQ draft only — review terms and moderation rules before submitting.",
    }


def build_compliance_checklist(crop_name: str, origin_country: str, destination_country: str) -> dict[str, Any]:
    c_clean, w1 = detect_prompt_injection(crop_name)
    o_clean, w2 = detect_prompt_injection(origin_country)
    d_clean, w3 = detect_prompt_injection(destination_country)
    warnings = w1 + w2 + w3

    origin = o_clean.upper()[:2] or "IN"
    dest = d_clean.upper()[:2] or "AE"
    is_fresh = any(k in c_clean.lower() for k in ("banana", "mango", "grape", "fruit", "veg", "onion"))

    items = [
        {"id": "commercial-invoice", "item": "Commercial Invoice & Packing List", "required": True, "authority_hint": "Exporter / seller"},
        {"id": "origin-cert", "item": "Certificate of Origin (CoO)", "required": True, "authority_hint": "Authorized chamber / agency"},
    ]
    if origin == "IN":
        items.append({"id": "dgft-iec", "item": "DGFT Importer-Exporter Code (IEC)", "required": True, "authority_hint": "DGFT India (verify live status)"})
        items.append({"id": "apeda-rcmc", "item": "APEDA RCMC (if scheduled horticultural/agri product)", "required": True, "authority_hint": "APEDA (verify product schedule)"})
    if is_fresh:
        items.extend([
            {"id": "phytosanitary", "item": "Phytosanitary Certificate", "required": True, "authority_hint": "National Plant Protection Organization"},
            {"id": "residue-test", "item": "MRL / Residue & Quality Inspection Report", "required": True, "authority_hint": "Accredited lab / destination buyer spec"},
            {"id": "cold-chain", "item": "Packhouse, Pre-cooling & Cold-Chain Plan", "required": True, "authority_hint": "Exporter / logistics partner"},
        ])
    if dest == "AE":
        items.append({"id": "uae-import-permit", "item": "UAE Importer Registration / Food Safety Clearance Check", "required": True, "authority_hint": "Destination importer (verify MOCCAE/municipality rules)"})

    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "lane": f"{origin} -> {dest}",
        "crop_name": c_clean,
        "checklist": items,
        "notice": "Guidance checklist only — NOT legal advice or government approval. Verify live official customs, SPS, and food-safety rules before shipment.",
    }


def calculate_landed_cost(
    *,
    quantity: Decimal,
    unit: str,
    fob_unit_price: Decimal,
    currency_code: str,
    freight_total: Decimal,
    insurance_total: Decimal,
    packhouse_total: Decimal,
    inspection_total: Decimal,
    port_handling_total: Decimal,
    duty_pct: Decimal,
    other_fees_total: Decimal,
) -> dict[str, Any]:
    fob_total = (quantity * fob_unit_price).quantize(Decimal("0.01"))
    cif_base = (fob_total + freight_total + insurance_total).quantize(Decimal("0.01"))
    duty_amount = (cif_base * (duty_pct / Decimal("100"))).quantize(Decimal("0.01"))
    total_landed = (
        cif_base + packhouse_total + inspection_total + port_handling_total + duty_amount + other_fees_total
    ).quantize(Decimal("0.01"))
    unit_landed = (total_landed / quantity).quantize(Decimal("0.01")) if quantity > 0 else Decimal("0")

    return {
        **BASE_META,
        "prompt_injection_warnings": [],
        "currency_code": currency_code.upper(),
        "unit": unit,
        "quantity": str(quantity),
        "formula": "total_landed = (qty * fob_unit_price) + freight + insurance + duty(pct of CIF) + packhouse + inspection + port_handling + other_fees",
        "breakdown": {
            "fob_total": str(fob_total),
            "freight_total": str(freight_total.quantize(Decimal("0.01"))),
            "insurance_total": str(insurance_total.quantize(Decimal("0.01"))),
            "cif_base": str(cif_base),
            "duty_pct": str(duty_pct),
            "duty_amount": str(duty_amount),
            "packhouse_total": str(packhouse_total.quantize(Decimal("0.01"))),
            "inspection_total": str(inspection_total.quantize(Decimal("0.01"))),
            "port_handling_total": str(port_handling_total.quantize(Decimal("0.01"))),
            "other_fees_total": str(other_fees_total.quantize(Decimal("0.01"))),
            "total_landed_cost": str(total_landed),
            "landed_cost_per_unit": str(unit_landed),
        },
        "assumptions": [
            "All inputs are treated as estimates in a single currency without automatic FX conversion.",
            "Customs duty rate, taxes, demurrage, and spoilage allowances must be verified independently.",
        ],
    }


def draft_b2b_message(
    *,
    purpose: str,
    recipient_name: str | None,
    crop_name: str | None,
    quantity: Decimal | None,
    unit: str | None,
    price_per_unit: Decimal | None,
    currency_code: str | None,
    notes: str | None,
) -> dict[str, Any]:
    warnings: list[str] = []
    parts = []
    for raw in (purpose, recipient_name or "", crop_name or "", notes or ""):
        clean, w = detect_prompt_injection(raw)
        warnings.extend(w)
        parts.append(clean)
    p_clean, r_clean, c_clean, n_clean = parts

    greeting = f"Hello {r_clean}," if r_clean else "Hello,"
    item = c_clean or "your agricultural produce"
    qty_line = f"Quantity: {quantity} {unit or 'mt'}\n" if quantity is not None else ""
    price_line = f"Indicative price: {currency_code or 'USD'} {price_per_unit}/{unit or 'mt'}\n" if price_per_unit is not None else ""
    note_line = f"Notes: {n_clean}\n" if n_clean else ""

    if "quote" in p_clean.lower():
        subject = f"Indicative quote — {item}"
        body = (
            f"{greeting}\n\n"
            f"Please find our indicative offer details for {item}:\n"
            f"{qty_line}{price_line}{note_line}\n"
            "All quantities, grading, packaging, and export schedules are subject to final inspection and mutual written confirmation.\n\n"
            "Best regards"
        )
    elif "follow" in p_clean.lower():
        subject = f"Follow-up on {item}"
        body = (
            f"{greeting}\n\n"
            f"Following up on our recent discussion regarding {item}.\n"
            f"{qty_line}{note_line}\n"
            "Please share any updated grading, sample, or delivery-window details.\n\n"
            "Best regards"
        )
    else:
        subject = f"Trade inquiry — {item}"
        body = (
            f"{greeting}\n\n"
            f"We would like to inquire about {item}.\n"
            f"{qty_line}{price_line}{note_line}\n"
            "Could you confirm availability, grade specifications, harvest window, and indicative terms?\n\n"
            "Best regards"
        )

    return {
        **BASE_META,
        "prompt_injection_warnings": warnings,
        "subject": subject,
        "body": body,
        "notice": "Draft only — never auto-sent. Review before sending in Messages.",
    }
