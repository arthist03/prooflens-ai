# Spreadsheet Formula Safety & Privacy Rules

- **Formula Injection Neutralization:** Every untrusted string cell (`document_id`, `merchant`, `invoice_number`, `description`, `confirmation_note`, duplicate alerts, bank description) is checked by `sanitize_cell_text` in `scripts/export_audit.py`. Any value whose trimmed or leading text starts with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with a single apostrophe (`'`) before writing CSV or `.xlsx` `inlineStr` cells.
- **Exact Numeric Cells in `.xlsx`:** Validated monetary numbers (`subtotal`, `discount`, `tax`, `total`, `discrepancy`) serialize cleanly as numeric cells (`<c t="n"><v>...</v></c>`) rather than untrusted text.
- **Zero Financial Retention:** The standalone Python scripts run purely on caller-supplied local file paths with zero network calls or hidden persistence.
