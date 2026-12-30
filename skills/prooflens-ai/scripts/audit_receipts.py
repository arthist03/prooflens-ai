#!/usr/bin/env python3
"""
ProofLens AI — Deterministic Decimal Receipt & Invoice Auditor.
Uses Python standard library Decimal math (zero float drift) across multiple currencies,
supports tax-exclusive & tax-inclusive bills, coupons, refunds, line-item math,
multi-component taxes, insufficient_data honesty guards, and cross-document duplicates.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from typing import Any

CURRENCY_SCALE: dict[str, tuple[str, int]] = {
    "USD": ("$", 2),
    "INR": ("₹", 2),
    "EUR": ("€", 2),
    "GBP": ("£", 2),
    "JPY": ("¥", 0),
    "CAD": ("CA$", 2),
    "AUD": ("A$", 2),
    "BHD": ("BHD", 3),
}

AUDIT_DISCLAIMER = (
    "Arithmetic verification assists human review and highlights potential billing "
    "discrepancies. It does not certify legal validity, tax compliance, or authenticity."
)


def parse_decimal_amount(value: Any, scale: int) -> Decimal | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        q = Decimal(10) ** (-scale)
        return Decimal(value).quantize(q, rounding=ROUND_HALF_UP)
    raw = str(value).strip()
    if not raw:
        return None

    paren_neg = raw.startswith("(") and raw.endswith(")")
    has_minus = raw.startswith("-") or " -" in raw or paren_neg
    numeric = re.sub(r"[^0-9.,]", "", raw)
    if not numeric or not re.search(r"\d", numeric):
        return None
    if ".." in numeric or ",," in numeric:
        return None

    last_dot = numeric.rfind(".")
    last_col = numeric.rfind(",")
    dec_sep: str | None = None
    if last_dot != -1 and last_col != -1:
        dec_sep = "." if last_dot > last_col else ","
    elif last_col != -1:
        after = len(numeric) - last_col - 1
        if scale > 0 and 1 <= after <= max(2, scale) and not re.search(r",\d{3},\d{3}", numeric):
            dec_sep = ","
    elif last_dot != -1:
        after = len(numeric) - last_dot - 1
        if not (scale == 0 and after == 3):
            dec_sep = "."

    if dec_sep:
        idx = numeric.rfind(dec_sep)
        whole = re.sub(r"[.,]", "", numeric[:idx]) or "0"
        frac = re.sub(r"[.,]", "", numeric[idx + 1 :])
        normalized = f"{whole}.{frac}" if frac else whole
    else:
        normalized = re.sub(r"[.,]", "", numeric)

    try:
        dec = Decimal(normalized)
    except InvalidOperation:
        return None

    q = Decimal(10) ** (-scale)
    dec = dec.quantize(q, rounding=ROUND_HALF_UP)
    return -dec if has_minus and dec != 0 else dec


def fmt_currency(val: Decimal | None, currency: str) -> str:
    if val is None:
        return "N/A"
    sym, scale = CURRENCY_SCALE.get(currency, ("$", 2))
    q = Decimal(10) ** (-scale)
    rounded = abs(val).quantize(q, rounding=ROUND_HALF_UP)
    sign = "-" if val < 0 else ""
    return f"{sign}{sym}{rounded}"


def _norm_token(raw: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(raw or "").lower())


def find_duplicates(docs: list[dict[str, Any]]) -> dict[str, list[dict[str, str]]]:
    out: dict[str, list[dict[str, str]]] = {str(d.get("document_id", i)): [] for i, d in enumerate(docs)}
    by_invoice: dict[str, list[dict[str, Any]]] = {}
    by_tuple: dict[str, list[dict[str, Any]]] = {}

    for idx, doc in enumerate(docs):
        doc_id = str(doc.get("document_id") or f"doc_{idx + 1}")
        merch = _norm_token(doc.get("merchant"))
        inv = _norm_token(doc.get("invoice_number"))
        date_s = _norm_token(doc.get("date"))
        ccy = str(doc.get("currency") or "USD").upper()
        _, scale = CURRENCY_SCALE.get(ccy, ("$", 2))
        tot = parse_decimal_amount(doc.get("total"), scale)

        if len(inv) >= 3 and len(merch) >= 2:
            by_invoice.setdefault(f"{merch}|{inv}", []).append({**doc, "_id": doc_id})
        if len(merch) >= 2 and len(date_s) == 8 and tot is not None:
            by_tuple.setdefault(f"{merch}|{date_s}|{ccy}|{tot}", []).append({**doc, "_id": doc_id})

    seen_pairs: set[str] = set()
    for bucket in by_invoice.values():
        if len(bucket) < 2:
            continue
        for a in bucket:
            for b in bucket:
                if a["_id"] == b["_id"]:
                    continue
                pair = f"{a['_id']}::{b['_id']}"
                if pair in seen_pairs:
                    continue
                seen_pairs.add(pair)
                out.setdefault(a["_id"], []).append(
                    {
                        "other_document_id": b["_id"],
                        "strength": "exact_invoice",
                        "reason": f"Matches merchant and invoice # ({a.get('invoice_number')}) of '{b['_id']}'.",
                    }
                )

    for bucket in by_tuple.values():
        if len(bucket) < 2:
            continue
        for a in bucket:
            for b in bucket:
                if a["_id"] == b["_id"]:
                    continue
                pair = f"{a['_id']}::{b['_id']}"
                if pair in seen_pairs:
                    continue
                seen_pairs.add(pair)
                out.setdefault(a["_id"], []).append(
                    {
                        "other_document_id": b["_id"],
                        "strength": "likely_duplicate",
                        "reason": f"Matches merchant, date ({a.get('date')}), and total ({a.get('total')}) of '{b['_id']}'.",
                    }
                )
    return out


def verify_single_document(
    doc: dict[str, Any],
    idx: int,
    *,
    tax_mode: str = "auto",
    tolerance_str: str | None = None,
    duplicates: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    doc_id = str(doc.get("document_id") or f"doc_{idx + 1}")
    ccy = str(doc.get("currency") or "USD").upper()
    if ccy not in CURRENCY_SCALE:
        ccy = "USD"
    _, scale = CURRENCY_SCALE[ccy]
    default_tol = Decimal(10) ** (-scale) if scale > 0 else Decimal(0)
    tol = (
        parse_decimal_amount(tolerance_str, scale)
        if tolerance_str is not None
        else default_tol
    ) or Decimal(0)

    subtotal = parse_decimal_amount(doc.get("subtotal"), scale)
    discount = parse_decimal_amount(doc.get("discount"), scale)
    tax = parse_decimal_amount(doc.get("tax"), scale)
    charges = parse_decimal_amount(doc.get("additional_charges"), scale)
    total = parse_decimal_amount(doc.get("total"), scale)

    checks: list[dict[str, Any]] = []
    missing_required: list[str] = []
    if total is None:
        missing_required.append("total")

    # 1. Line-item math & subtotal sum
    raw_items = doc.get("line_items") or []
    complete_line_totals: list[Decimal] = []
    all_lines_have_total = bool(raw_items)
    for li_idx, item in enumerate(raw_items):
        qty = Decimal(str(item.get("quantity", 1)))
        unit_p = parse_decimal_amount(item.get("unit_price"), scale)
        line_tot = parse_decimal_amount(item.get("total"), scale)
        desc = str(item.get("description") or f"Item {li_idx + 1}")
        if line_tot is None:
            all_lines_have_total = False
        else:
            complete_line_totals.append(line_tot)

        if unit_p is not None and line_tot is not None and qty > 0:
            expected_li = (qty * unit_p).quantize(Decimal(10) ** (-scale), rounding=ROUND_HALF_UP)
            delta = line_tot - expected_li
            if abs(delta) > tol:
                checks.append(
                    {
                        "id": f"line_{li_idx + 1}",
                        "label": f"Line item: {desc}",
                        "status": "fail",
                        "discrepancy": str(delta),
                        "explanation": (
                            f"Line total {fmt_currency(line_tot, ccy)} differs from "
                            f"{qty} x {fmt_currency(unit_p, ccy)} = {fmt_currency(expected_li, ccy)} by {fmt_currency(delta, ccy)}."
                        ),
                    }
                )

    if all_lines_have_total and subtotal is not None:
        items_sum = sum(complete_line_totals, Decimal(0))
        delta = subtotal - items_sum
        status = "pass" if delta == 0 else ("warning" if abs(delta) <= tol else "fail")
        checks.append(
            {
                "id": "line_items_subtotal",
                "label": "Line items sum vs Subtotal",
                "status": status,
                "discrepancy": str(delta),
                "explanation": f"Sum of {len(complete_line_totals)} items = {fmt_currency(items_sum, ccy)} vs Subtotal {fmt_currency(subtotal, ccy)}.",
            }
        )

    # 2. Tax components consistency
    tax_parts = doc.get("tax_components") or []
    if len(tax_parts) > 1 and tax is not None:
        part_vals = [parse_decimal_amount(p.get("amount"), scale) for p in tax_parts]
        if all(v is not None for v in part_vals):
            sum_parts = sum([v for v in part_vals if v is not None], Decimal(0))
            delta = tax - sum_parts
            status = "pass" if delta == 0 else ("warning" if abs(delta) <= tol else "fail")
            checks.append(
                {
                    "id": "tax_components_sum",
                    "label": "Tax components sum",
                    "status": status,
                    "discrepancy": str(delta),
                    "explanation": f"Tax components sum to {fmt_currency(sum_parts, ccy)} vs total tax {fmt_currency(tax, ccy)}.",
                }
            )

    # 3. Document Total equation & honest insufficient_data guard
    base_sub = subtotal if subtotal is not None else (
        sum(complete_line_totals, Decimal(0)) if all_lines_have_total else None
    )
    if base_sub is None:
        missing_required.append("subtotal or complete line_items")

    disc_val = abs(discount) if discount is not None else Decimal(0)
    is_refund = (total is not None and total < 0) or (base_sub is not None and base_sub < 0)
    signed_disc = -disc_val if is_refund else disc_val
    tax_val = tax if tax is not None else Decimal(0)
    charges_val = charges if charges is not None else Decimal(0)

    resolved_mode = "inclusive" if tax_mode == "inclusive" else "exclusive"
    total_discrepancy: Decimal | None = None

    if base_sub is not None and total is not None:
        excl_exp = base_sub - signed_disc + tax_val + charges_val
        incl_exp = base_sub - signed_disc + charges_val
        if tax_mode == "auto" and tax_val != 0 and abs(total - incl_exp) <= tol < abs(total - excl_exp):
            resolved_mode = "inclusive"
        expected_total = incl_exp if resolved_mode == "inclusive" else excl_exp
        delta = total - expected_total
        total_discrepancy = delta
        chk_status = "pass" if delta == 0 else ("warning" if abs(delta) <= tol else "fail")
        checks.append(
            {
                "id": "grand_total_equation",
                "label": "Document total equation",
                "status": chk_status,
                "expected": str(expected_total),
                "actual": str(total),
                "discrepancy": str(delta),
                "explanation": (
                    f"Balanced ({resolved_mode})."
                    if chk_status != "fail"
                    else f"Discrepancy of {fmt_currency(delta, ccy)} ({resolved_mode}): expected {fmt_currency(expected_total, ccy)} vs billed {fmt_currency(total, ccy)}."
                ),
            }
        )
    else:
        checks.append(
            {
                "id": "grand_total_equation",
                "label": "Document total equation",
                "status": "skipped",
                "discrepancy": None,
                "explanation": f"Insufficient data to verify arithmetic ({', '.join(missing_required)} missing).",
            }
        )

    dups = duplicates or []
    has_fail = any(c["status"] == "fail" for c in checks)
    has_skipped_core = base_sub is None or total is None
    confirmed = bool(doc.get("confirmed_by_user", False))

    if has_fail or dups:
        overall = "confirmed_with_warnings" if confirmed else "discrepancy"
        headline = (
            "Warnings acknowledged by reviewer"
            if confirmed
            else (
                f"Discrepancy found: {fmt_currency(total_discrepancy, ccy)}"
                if has_fail and total_discrepancy is not None
                else "Arithmetic discrepancy or duplicate detected"
            )
        )
    elif has_skipped_core:
        overall = "confirmed_with_warnings" if confirmed else "insufficient_data"
        headline = f"Insufficient data ({', '.join(missing_required)} missing)"
    else:
        overall = "balanced"
        headline = "All extracted totals balance"

    return {
        "document_id": doc_id,
        "document_name": str(doc.get("document_name") or doc_id),
        "merchant": doc.get("merchant"),
        "invoice_number": doc.get("invoice_number"),
        "date": doc.get("date"),
        "currency": ccy,
        "subtotal": str(subtotal) if subtotal is not None else None,
        "discount": str(discount) if discount is not None else None,
        "tax": str(tax) if tax is not None else None,
        "additional_charges": str(charges) if charges is not None else None,
        "total": str(total) if total is not None else None,
        "line_items": raw_items,
        "verification": {
            "status": overall,
            "resolved_tax_mode": resolved_mode,
            "discrepancy": str(total_discrepancy) if total_discrepancy is not None else None,
            "headline": headline,
            "checks": checks,
            "duplicates": dups,
            "confirmation_note": doc.get("confirmation_note"),
            "disclaimer": AUDIT_DISCLAIMER,
        },
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Audit extracted receipts/invoices using exact Decimal math.")
    parser.add_argument("--input", required=True, help="Path to extracted receipts JSON file (list or {documents: [...]})")
    parser.add_argument("--output", required=True, help="Path to write JSON audit report")
    parser.add_argument("--tax-mode", choices=["auto", "exclusive", "inclusive"], default="auto")
    parser.add_argument("--tolerance", default=None, help="Rounding tolerance in currency units (e.g. 0.01)")
    args = parser.parse_args(argv)

    raw_payload = json.loads(Path(args.input).read_text(encoding="utf-8"))
    docs: list[dict[str, Any]] = (
        raw_payload["documents"] if isinstance(raw_payload, dict) and "documents" in raw_payload else raw_payload
    )
    if not isinstance(docs, list):
        print("Error: input JSON must be a list or contain a 'documents' list.", file=sys.stderr)
        return 2

    dups_map = find_duplicates(docs)
    audited = [
        verify_single_document(
            d,
            idx,
            tax_mode=args.tax_mode,
            tolerance_str=args.tolerance,
            duplicates=dups_map.get(str(d.get("document_id") or f"doc_{idx + 1}"), []),
        )
        for idx, d in enumerate(docs)
    ]

    summary = {
        "schema_version": "1.0",
        "disclaimer": AUDIT_DISCLAIMER,
        "document_count": len(audited),
        "balanced_count": sum(1 for a in audited if a["verification"]["status"] == "balanced"),
        "discrepancy_count": sum(1 for a in audited if a["verification"]["status"] == "discrepancy"),
        "insufficient_data_count": sum(1 for a in audited if a["verification"]["status"] == "insufficient_data"),
        "documents": audited,
    }
    Path(args.output).write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(
        f"Audited {summary['document_count']} documents: "
        f"{summary['balanced_count']} balanced, "
        f"{summary['discrepancy_count']} discrepancy/duplicate, "
        f"{summary['insufficient_data_count']} insufficient_data -> {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
