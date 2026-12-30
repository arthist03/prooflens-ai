# Extraction Schema & Currency Rules

Pass a JSON list (or `{ "documents": [...] }`) formatted like the example below into `scripts/audit_receipts.py`:

```json
{
  "documents": [
    {
      "document_id": "cafe_01",
      "document_name": "cafe_receipt.jpg",
      "merchant": "Harbor Roasters Cafe",
      "invoice_number": "HR-2026-4410",
      "date": "2026-11-14",
      "currency": "USD",
      "subtotal": "13.25",
      "discount": "1.25",
      "tax": "1.08",
      "additional_charges": "1.50",
      "total": "14.58",
      "tax_components": [
        { "label": "Sales Tax", "amount": "1.08" }
      ],
      "line_items": [
        { "description": "Oat Cortado", "quantity": 2, "unit_price": "4.50", "total": "9.00" },
        { "description": "Almond Croissant", "quantity": 1, "unit_price": "4.25", "total": "4.25" }
      ]
    }
  ]
}
```

## Supported Currencies & Decimal Scales
- `USD` (`$`, 2 decimals)
- `INR` (`₹`, 2 decimals)
- `EUR` (`€`, 2 decimals)
- `GBP` (`£`, 2 decimals)
- `JPY` (`¥`, 0 decimals)
- `CAD` (`CA$`, 2 decimals)
- `AUD` (`A$`, 2 decimals)
- `BHD` (`BHD`, 3 decimals)
