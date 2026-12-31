"""Self-contained standard-library test suite for the ProofLens AI Agent Skill."""

from __future__ import annotations

import sys
import unittest
import xml.etree.ElementTree as ET
import zipfile
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory

SCRIPTS_DIR = Path(__file__).resolve().parents[1] / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from audit_receipts import find_duplicates, verify_single_document  # noqa: E402
from export_audit import sanitize_cell_text, write_csv_report, write_xlsx_report  # noqa: E402
from reconcile_transactions import load_bank_csv, normalize_merchant, reconcile  # noqa: E402


class TestProofLensSkillScripts(unittest.TestCase):
    def test_audit_exclusive_inclusive_discrepancy_and_insufficient_data(self) -> None:
        balanced = verify_single_document(
            {
                "document_id": "d1",
                "currency": "USD",
                "subtotal": "13.25",
                "discount": "1.25",
                "tax": "1.08",
                "additional_charges": "1.50",
                "total": "14.58",
            },
            0,
        )
        self.assertEqual(balanced["verification"]["status"], "balanced")

        inclusive = verify_single_document(
            {
                "document_id": "d2",
                "currency": "GBP",
                "subtotal": "10.00",
                "tax": "1.67",
                "total": "10.00",
            },
            1,
            tax_mode="auto",
        )
        self.assertEqual(inclusive["verification"]["status"], "balanced")
        self.assertEqual(inclusive["verification"]["resolved_tax_mode"], "inclusive")

        overcharge = verify_single_document(
            {
                "document_id": "d3",
                "currency": "USD",
                "subtotal": "118.50",
                "tax": "9.48",
                "total": "129.38",
            },
            2,
        )
        self.assertEqual(overcharge["verification"]["status"], "discrepancy")
        self.assertEqual(overcharge["verification"]["discrepancy"], "1.40")

        missing = verify_single_document(
            {"document_id": "d4", "currency": "USD", "total": "25.00"}, 3
        )
        self.assertEqual(missing["verification"]["status"], "insufficient_data")

    def test_duplicate_detection_and_bipartite_reconciliation(self) -> None:
        docs = [
            {
                "document_id": "r1",
                "merchant": "Blue Bottle Coffee",
                "date": "2026-11-10",
                "currency": "USD",
                "total": "12.00",
            },
            {
                "document_id": "r2",
                "merchant": "Metro Transit",
                "date": "2026-11-10",
                "currency": "USD",
                "total": "12.00",
            },
        ]
        dups = find_duplicates(docs)
        self.assertEqual(dups["r1"], [])
        self.assertEqual(normalize_merchant("TST* BLUE BOTTLE #44"), "blue bottle")

        with TemporaryDirectory() as tmp:
            csv_path = Path(tmp) / "bank.csv"
            csv_path.write_text(
                "\n".join(
                    [
                        "Date,Description,Amount,Currency",
                        "2026-11-10,BLUE BOTTLE CAFE,12.00,USD",
                        "2026-11-10,METRO RAIL PASS,12.00,USD",
                        "2026-11-11,UNEXPECTED SUBSCRIPTION,19.99,USD",
                    ]
                ),
                encoding="utf-8",
            )
            txs, skipped = load_bank_csv(csv_path)
            self.assertEqual(skipped, 0)
            res = reconcile(docs, txs, window_days=5, tolerance_dec=Decimal("0"))
            self.assertEqual(res["matched_count"], 2)
            self.assertEqual(res["unmatched_transactions_count"], 1)

    def test_formula_safe_csv_and_valid_xlsx_export(self) -> None:
        self.assertEqual(sanitize_cell_text("=SUM(A1)"), "'=SUM(A1)")
        self.assertEqual(sanitize_cell_text("@cmd"), "'@cmd")
        self.assertEqual(sanitize_cell_text("Cafe"), "Cafe")

        audit_doc = verify_single_document(
            {
                "document_id": "d_inj",
                "merchant": '=HYPERLINK("https://evil.test","Open")',
                "subtotal": "10.00",
                "tax": "1.00",
                "total": "11.00",
            },
            0,
        )
        payload = {"schema_version": "1.0", "documents": [audit_doc]}
        with TemporaryDirectory() as tmp:
            csv_out = Path(tmp) / "out.csv"
            xlsx_out = Path(tmp) / "out.xlsx"
            write_csv_report(csv_out, payload, None)
            write_xlsx_report(xlsx_out, payload, None)
            self.assertIn("'=HYPERLINK", csv_out.read_text(encoding="utf-8"))
            with zipfile.ZipFile(xlsx_out, "r") as zf:
                self.assertIsNone(zf.testzip())
                for name in zf.namelist():
                    ET.fromstring(zf.read(name))


if __name__ == "__main__":
    unittest.main()
