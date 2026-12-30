import { describe, expect, it } from 'vitest';
import {
  exportAuditToCsv,
  exportAuditToJson,
  minorUnitsToExactDecimalString,
  sanitizeSpreadsheetText,
  type AuditExportRecord,
} from '../domain/exportFormatter';
import { extractStructuredDocument } from '../domain/structuredExtractor';
import { verifyExtractedDocument } from '../domain/verificationEngine';
import { exportAuditToXlsxBytes } from '../services/excelExporter';
import { US_CAFE_RECEIPT_WORDS } from './fixtures/receiptFixtures';

describe('exportFormatter & formula-injection-safe CSV/Excel/JSON exports', () => {
  function makeInjectedRecord(): AuditExportRecord {
    const doc = extractStructuredDocument('doc-inj', US_CAFE_RECEIPT_WORDS);
    doc.merchant = {
      ...doc.merchant,
      value: '=HYPERLINK("https://evil.example","Click")',
    };
    doc.lineItems[0] = {
      ...doc.lineItems[0]!,
      description: '+SUM(1,2) Coffee, "Roast"',
    };
    const verification = verifyExtractedDocument(doc, {
      confirmedByUser: true,
      confirmationNote: '@cmd|calc',
    });
    return {
      documentName: '-malicious.png',
      extracted: doc,
      originalOcrTotalMinorUnits: 1458,
      verification,
    };
  }

  it('neutralizes formula triggers (=, +, -, @, tab, CR) on untrusted strings', () => {
    expect(sanitizeSpreadsheetText('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetText('  +1+1')).toBe("'  +1+1");
    expect(sanitizeSpreadsheetText('-cmd')).toBe("'-cmd");
    expect(sanitizeSpreadsheetText('@IMPORTXML()')).toBe("'@IMPORTXML()");
    expect(sanitizeSpreadsheetText('\t=1')).toBe("'\t=1");
    expect(sanitizeSpreadsheetText('\r=1')).toBe("'\r=1");
    expect(sanitizeSpreadsheetText('Harbor Roasters')).toBe('Harbor Roasters');
  });

  it('preserves exact currency scale decimals without IEEE-754 drift', () => {
    expect(minorUnitsToExactDecimalString(1458, 'USD')).toBe('14.58');
    expect(minorUnitsToExactDecimalString(-5400, 'USD')).toBe('-54.00');
    expect(minorUnitsToExactDecimalString(1980, 'JPY')).toBe('1980');
    expect(minorUnitsToExactDecimalString(12500, 'BHD')).toBe('12.500');
  });

  it('generates formula-safe RFC-4180 CSV with summary and line items', () => {
    const csv = exportAuditToCsv([makeInjectedRecord()]);
    expect(csv).toContain("'-malicious.png");
    expect(csv).toContain('"\'=HYPERLINK(""https://evil.example"",""Click"")"');
    expect(csv).toContain('"\'+SUM(1,2) Coffee, ""Roast"""');
    expect(csv).toContain("'@cmd|calc");
    expect(csv).toContain('14.58');
  });

  it('generates valid PKZIP OOXML .xlsx bytes containing neutralized inline strings and numeric cells', () => {
    const bytes = exportAuditToXlsxBytes([makeInjectedRecord()]);
    // PK\x03\x04 local file header signature
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const decodedAscii = new TextDecoder().decode(bytes);
    expect(decodedAscii).toContain('[Content_Types].xml');
    expect(decodedAscii).toContain('xl/worksheets/sheet1.xml');
    expect(decodedAscii).toContain('xl/worksheets/sheet2.xml');
    expect(decodedAscii).toContain('&apos;=HYPERLINK');
    expect(decodedAscii).toContain('<v>14.58</v>');
  });

  it('exports structured JSON with schema_version, disclaimer, and original OCR totals', () => {
    const jsonText = exportAuditToJson([makeInjectedRecord()]);
    const parsed = JSON.parse(jsonText) as {
      schema_version: string;
      disclaimer: string;
      document_count: number;
      documents: Array<{ original_ocr_total_minor_units: number }>;
    };
    expect(parsed.schema_version).toBe('1.0');
    expect(parsed.document_count).toBe(1);
    expect(parsed.documents[0]?.original_ocr_total_minor_units).toBe(1458);
    expect(parsed.disclaimer).toMatch(/assists document review/i);
  });
});
