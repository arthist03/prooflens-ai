import type { ExtractedDocument } from './extractionSchema';
import { CURRENCY_SPECS, type CurrencyCode } from './monetary';
import type { VerificationSummary } from './verificationEngine';

export interface AuditExportRecord {
  documentName: string;
  extracted: ExtractedDocument;
  originalOcrTotalMinorUnits: number | null;
  verification: VerificationSummary;
  exportedAtIso?: string;
}

const FORMULA_TRIGGER_RE = /^[\s]*[=+\-@\t\r]/;

/**
 * Neutralize OWASP Spreadsheet/CSV Formula Injection in untrusted text cells
 * by prefixing a single quote when the trimmed or raw value begins with =, +, -, @, tab, or CR.
 */
export function sanitizeSpreadsheetText(raw: string): string {
  if (raw.length === 0) return '';
  if (FORMULA_TRIGGER_RE.test(raw) || /^[\t\r]/.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

/**
 * Convert integer minor units to an exact decimal string (e.g. 1458 scale 2 -> "14.58", -5400 -> "-54.00")
 * without binary floating-point rounding drift.
 */
export function minorUnitsToExactDecimalString(
  minorUnits: number | null,
  currency: CurrencyCode,
): string {
  if (minorUnits === null) return '';
  const scale = CURRENCY_SPECS[currency].scale;
  const sign = minorUnits < 0 ? '-' : '';
  const abs = Math.abs(minorUnits);
  const factor = 10 ** scale;
  const whole = Math.floor(abs / factor);
  if (scale === 0) {
    return `${sign}${whole}`;
  }
  const frac = String(abs % factor).padStart(scale, '0');
  return `${sign}${whole}.${frac}`;
}

export function formatCsvCell(
  value: string | number | null | undefined,
  isUntrustedText: boolean,
): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  const safe = isUntrustedText ? sanitizeSpreadsheetText(str) : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvRowsForRecords(records: AuditExportRecord[]): {
  headers: string[];
  rows: Array<Array<{ value: string | number | null; untrusted: boolean; numeric?: boolean }>>;
} {
  const headers = [
    'Document File',
    'Merchant',
    'Date',
    'Invoice #',
    'Currency',
    'Subtotal',
    'Discount',
    'Tax',
    'Charges',
    'Total',
    'Original OCR Total',
    'Discrepancy',
    'Audit Status',
    'Tax Mode',
    'Duplicate Warnings',
    'Human Confirmation Note',
  ];

  const rows = records.map(({ documentName, extracted, originalOcrTotalMinorUnits, verification }) => {
    const ccy = extracted.currency;
    return [
      { value: documentName, untrusted: true },
      { value: extracted.merchant.value ?? '', untrusted: true },
      { value: extracted.date.value ?? '', untrusted: true },
      { value: extracted.invoiceNumber.value ?? '', untrusted: true },
      { value: ccy, untrusted: false },
      {
        value: minorUnitsToExactDecimalString(extracted.subtotalMinorUnits.value, ccy),
        untrusted: false,
        numeric: extracted.subtotalMinorUnits.value !== null,
      },
      {
        value: minorUnitsToExactDecimalString(extracted.discountMinorUnits.value, ccy),
        untrusted: false,
        numeric: extracted.discountMinorUnits.value !== null,
      },
      {
        value: minorUnitsToExactDecimalString(extracted.taxMinorUnits.value, ccy),
        untrusted: false,
        numeric: extracted.taxMinorUnits.value !== null,
      },
      {
        value: minorUnitsToExactDecimalString(extracted.additionalChargesMinorUnits.value, ccy),
        untrusted: false,
        numeric: extracted.additionalChargesMinorUnits.value !== null,
      },
      {
        value: minorUnitsToExactDecimalString(extracted.totalMinorUnits.value, ccy),
        untrusted: false,
        numeric: extracted.totalMinorUnits.value !== null,
      },
      {
        value: minorUnitsToExactDecimalString(originalOcrTotalMinorUnits, ccy),
        untrusted: false,
        numeric: originalOcrTotalMinorUnits !== null,
      },
      {
        value: minorUnitsToExactDecimalString(verification.totalDiscrepancyMinorUnits, ccy),
        untrusted: false,
        numeric: verification.totalDiscrepancyMinorUnits !== null,
      },
      { value: verification.status, untrusted: false },
      { value: verification.resolvedTaxMode, untrusted: false },
      {
        value: verification.duplicates.map((d) => d.reason).join(' | '),
        untrusted: true,
      },
      { value: verification.confirmationNote ?? '', untrusted: true },
    ];
  });

  return { headers, rows };
}

export function exportAuditToCsv(records: AuditExportRecord[]): string {
  const { headers, rows } = buildCsvRowsForRecords(records);
  const lines = [headers.map((h) => formatCsvCell(h, false)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => formatCsvCell(cell.value, cell.untrusted)).join(','));
  }

  // Append line items table cleanly when any record has items
  const hasLineItems = records.some((r) => r.extracted.lineItems.length > 0);
  if (hasLineItems) {
    lines.push('');
    lines.push(
      ['Document File', 'Item #', 'Description', 'Quantity', 'Unit Price', 'Line Total', 'Currency']
        .map((h) => formatCsvCell(h, false))
        .join(','),
    );
    for (const r of records) {
      const ccy = r.extracted.currency;
      r.extracted.lineItems.forEach((item, idx) => {
        lines.push(
          [
            formatCsvCell(r.documentName, true),
            formatCsvCell(idx + 1, false),
            formatCsvCell(item.description, true),
            formatCsvCell(item.quantity, false),
            formatCsvCell(minorUnitsToExactDecimalString(item.unitPriceMinorUnits, ccy), false),
            formatCsvCell(minorUnitsToExactDecimalString(item.totalMinorUnits, ccy), false),
            formatCsvCell(ccy, false),
          ].join(','),
        );
      });
    }
  }

  return lines.join('\r\n');
}

export function exportAuditToJson(records: AuditExportRecord[]): string {
  const payload = {
    schema_version: '1.0',
    generated_at: new Date().toISOString(),
    disclaimer:
      'ProofLens AI assists document review. It does not certify legal validity, tax compliance, or document authenticity.',
    document_count: records.length,
    documents: records.map((r) => ({
      document_id: r.extracted.documentId,
      document_name: r.documentName,
      currency: r.extracted.currency,
      currency_scale: r.extracted.currencyScale,
      original_ocr_total_minor_units: r.originalOcrTotalMinorUnits,
      extracted: r.extracted,
      verification: r.verification,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
