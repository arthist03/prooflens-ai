#!/usr/bin/env python3
"""
ProofLens AI — Formula-Injection-Safe CSV, Dependency-Free Excel (.xlsx), and JSON Exporter.
Neutralizes OWASP spreadsheet formula triggers (=, +, -, @, tab, CR) on untrusted strings
and packages multi-sheet OOXML .xlsx workbooks via standard library zipfile + XML escaping.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import zipfile
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

FORMULA_TRIGGER_RE = re.compile(r"^[\s]*[=+\-@\t\r]")


def sanitize_cell_text(raw: Any) -> str:
    if raw is None:
        return ""
    s = str(raw)
    if s and (FORMULA_TRIGGER_RE.match(s) or s[0] in ("\t", "\r")):
        return f"'{s}"
    return s


def _strip_bad_xml_chars(s: str) -> str:
    return "".join(
        ch for ch in s if ch in ("\t", "\n", "\r") or (ord(ch) >= 0x20 and ord(ch) not in (0xFFFE, 0xFFFF))
    )


def _col_letter(zero_idx: int) -> str:
    n = zero_idx + 1
    out = ""
    while n > 0:
        rem = (n - 1) % 26
        out = chr(65 + rem) + out
        n = (n - 1) // 26
    return out


def _build_worksheet_xml(headers: list[str], rows: list[list[tuple[Any, bool, bool]]]) -> str:
    """Build strict OOXML sheet XML where tuple is (value, is_untrusted_text, is_numeric)."""
    row_xml: list[str] = []
    hdr_cells = "".join(
        f'<c r="{_col_letter(ci)}1" t="inlineStr"><is><t>{xml_escape(h)}</t></is></c>'
        for ci, h in enumerate(headers)
    )
    row_xml.append(f'<row r="1">{hdr_cells}</row>')

    for r_idx, row in enumerate(rows, start=2):
        cells: list[str] = []
        for c_idx, (val, untrusted, is_num) in enumerate(row):
            if val is None or val == "":
                continue
            ref = f"{_col_letter(c_idx)}{r_idx}"
            if is_num and re.fullmatch(r"-?\d+(?:\.\d+)?", str(val).strip()):
                cells.append(f'<c r="{ref}" t="n"><v>{str(val).strip()}</v></c>')
            else:
                text = sanitize_cell_text(val) if untrusted else str(val)
                safe = xml_escape(_strip_bad_xml_chars(text), entities={"'": "&apos;", '"': "&quot;"})
                cells.append(f'<c r="{ref}" t="inlineStr"><is><t>{safe}</t></is></c>')
        row_xml.append(f'<row r="{r_idx}">{"".join(cells)}</row>')

    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"<sheetData>{''.join(row_xml)}</sheetData>"
        "</worksheet>"
    )


def _prepare_tables(
    audit_payload: dict[str, Any],
    reconcile_payload: dict[str, Any] | None,
) -> tuple[
    list[str],
    list[list[tuple[Any, bool, bool]]],
    list[str],
    list[list[tuple[Any, bool, bool]]],
    list[str],
    list[list[tuple[Any, bool, bool]]],
]:
    docs = audit_payload.get("documents", [])
    summary_headers = [
        "Document ID",
        "Merchant",
        "Date",
        "Invoice #",
        "Currency",
        "Subtotal",
        "Discount",
        "Tax",
        "Charges",
        "Total",
        "Discrepancy",
        "Audit Status",
        "Tax Mode",
        "Duplicates",
        "Notes",
    ]
    summary_rows: list[list[tuple[Any, bool, bool]]] = []
    item_headers = ["Document ID", "Item #", "Description", "Quantity", "Unit Price", "Line Total", "Currency"]
    item_rows: list[list[tuple[Any, bool, bool]]] = []

    for doc in docs:
        v = doc.get("verification", {})
        dup_str = " | ".join(d.get("reason", "") for d in v.get("duplicates", []))
        summary_rows.append(
            [
                (doc.get("document_id"), True, False),
                (doc.get("merchant") or "", True, False),
                (doc.get("date") or "", True, False),
                (doc.get("invoice_number") or "", True, False),
                (doc.get("currency") or "USD", False, False),
                (doc.get("subtotal"), False, True),
                (doc.get("discount"), False, True),
                (doc.get("tax"), False, True),
                (doc.get("additional_charges"), False, True),
                (doc.get("total"), False, True),
                (v.get("discrepancy"), False, True),
                (v.get("status"), False, False),
                (v.get("resolved_tax_mode"), False, False),
                (dup_str, True, False),
                (v.get("confirmation_note") or "", True, False),
            ]
        )
        for idx, li in enumerate(doc.get("line_items") or [], start=1):
            item_rows.append(
                [
                    (doc.get("document_id"), True, False),
                    (idx, False, True),
                    (li.get("description") or "", True, False),
                    (li.get("quantity") or 1, False, True),
                    (li.get("unit_price"), False, True),
                    (li.get("total"), False, True),
                    (doc.get("currency") or "USD", False, False),
                ]
            )

    recon_headers = [
        "Status",
        "Confidence",
        "Receipt ID",
        "Receipt Merchant",
        "Bank Row #",
        "Bank Description",
        "Amount",
        "Currency",
        "Reasons",
    ]
    recon_rows: list[list[tuple[Any, bool, bool]]] = []
    if reconcile_payload:
        for m in reconcile_payload.get("matches", []):
            recon_rows.append(
                [
                    (m.get("status"), False, False),
                    (f"{round(float(m.get('confidence', 0)) * 100)}%", False, False),
                    (m.get("receipt_id"), True, False),
                    (m.get("receipt_merchant"), True, False),
                    (m.get("transaction_row"), False, True),
                    (m.get("transaction_description"), True, False),
                    (m.get("transaction_amount"), False, True),
                    (m.get("currency"), False, False),
                    (" | ".join(m.get("reasons", [])), True, False),
                ]
            )
        for tx in reconcile_payload.get("unmatched_transactions", []):
            recon_rows.append(
                [
                    ("unmatched_transaction", False, False),
                    ("0%", False, False),
                    ("", False, False),
                    ("", False, False),
                    (tx.get("row_index"), False, True),
                    (tx.get("description"), True, False),
                    (tx.get("amount"), False, True),
                    (tx.get("currency"), False, False),
                    ("No matching receipt found", False, False),
                ]
            )

    return summary_headers, summary_rows, item_headers, item_rows, recon_headers, recon_rows


def write_csv_report(out_path: Path, audit_payload: dict[str, Any], reconcile_payload: dict[str, Any] | None) -> None:
    sh, srows, ih, irows, rh, rrows = _prepare_tables(audit_payload, reconcile_payload)
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")
    writer.writerow(sh)
    for r in srows:
        writer.writerow([sanitize_cell_text(v) if untrusted else ("" if v is None else v) for v, untrusted, _ in r])
    if irows:
        writer.writerow([])
        writer.writerow(ih)
        for r in irows:
            writer.writerow([sanitize_cell_text(v) if untrusted else ("" if v is None else v) for v, untrusted, _ in r])
    if rrows:
        writer.writerow([])
        writer.writerow(rh)
        for r in rrows:
            writer.writerow([sanitize_cell_text(v) if untrusted else ("" if v is None else v) for v, untrusted, _ in r])
    out_path.write_text(buf.getvalue(), encoding="utf-8")


def write_xlsx_report(out_path: Path, audit_payload: dict[str, Any], reconcile_payload: dict[str, Any] | None) -> None:
    sh, srows, ih, irows, rh, rrows = _prepare_tables(audit_payload, reconcile_payload)
    sheets: list[tuple[str, str]] = [
        ("Audit Summary", _build_worksheet_xml(sh, srows)),
        ("Line Items", _build_worksheet_xml(ih, irows)),
    ]
    if reconcile_payload is not None:
        sheets.append(("Reconciliation", _build_worksheet_xml(rh, rrows)))

    overrides = "".join(
        f'<Override PartName="/xl/worksheets/sheet{i}.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        for i in range(1, len(sheets) + 1)
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        f"{overrides}</Types>"
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        "</Relationships>"
    )
    wb_sheets = "".join(
        f'<sheet name="{xml_escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
        for i, (name, _) in enumerate(sheets, start=1)
    )
    workbook = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f"<sheets>{wb_sheets}</sheets></workbook>"
    )
    wb_rels_items = "".join(
        f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>'
        for i in range(1, len(sheets) + 1)
    )
    wb_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f"{wb_rels_items}</Relationships>"
    )

    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types.encode("utf-8"))
        zf.writestr("_rels/.rels", root_rels.encode("utf-8"))
        zf.writestr("xl/workbook.xml", workbook.encode("utf-8"))
        zf.writestr("xl/_rels/workbook.xml.rels", wb_rels.encode("utf-8"))
        for i, (_, xml_body) in enumerate(sheets, start=1):
            zf.writestr(f"xl/worksheets/sheet{i}.xml", xml_body.encode("utf-8"))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Export ProofLens AI audit results safely to CSV/XLSX/JSON.")
    parser.add_argument("--audit", required=True, help="JSON output from audit_receipts.py")
    parser.add_argument("--reconciled", default=None, help="Optional JSON output from reconcile_transactions.py")
    parser.add_argument("--csv-out", default=None, help="Output CSV path")
    parser.add_argument("--xlsx-out", default=None, help="Output Excel .xlsx path")
    parser.add_argument("--json-out", default=None, help="Combined JSON output path")
    args = parser.parse_args(argv)

    audit_payload = json.loads(Path(args.audit).read_text(encoding="utf-8"))
    recon_payload = json.loads(Path(args.reconciled).read_text(encoding="utf-8")) if args.reconciled else None

    if args.csv_out:
        write_csv_report(Path(args.csv_out), audit_payload, recon_payload)
    if args.xlsx_out:
        write_xlsx_report(Path(args.xlsx_out), audit_payload, recon_payload)
    if args.json_out:
        combined = {"audit": audit_payload, "reconciliation": recon_payload}
        Path(args.json_out).write_text(json.dumps(combined, indent=2), encoding="utf-8")

    print("Export complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
