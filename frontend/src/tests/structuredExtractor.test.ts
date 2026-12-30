import { describe, expect, it } from 'vitest';
import {
  createUndoRedoState,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../domain/extractionSchema';
import {
  extractStructuredDocument,
  groupWordsIntoSpatialLines,
  parseDateString,
} from '../domain/structuredExtractor';
import {
  EU_COMMA_DECIMAL_WORDS,
  INR_GST_INVOICE_WORDS,
  JPY_ZERO_DECIMAL_WORDS,
  US_CAFE_RECEIPT_WORDS,
} from './fixtures/receiptFixtures';

describe('structuredExtractor & ALG-04 spatial sweep-line grouping', () => {
  it('groups shuffled OCR words into top-to-bottom spatial lines preserving left-to-right reading order', () => {
    const shuffled = [...US_CAFE_RECEIPT_WORDS].reverse();
    const lines = groupWordsIntoSpatialLines(shuffled);
    expect(lines[0]?.text).toBe('HARBOR ROASTERS CAFE');
    expect(lines[lines.length - 1]?.text).toBe('Grand Total $14.58');
  });

  it('extracts merchant, invoice #, date, discount, tax, charges, total, and line items with bboxes', () => {
    const doc = extractStructuredDocument('doc-us', US_CAFE_RECEIPT_WORDS);
    expect(doc.currency).toBe('USD');
    expect(doc.merchant.value).toBe('HARBOR ROASTERS CAFE');
    expect(doc.merchant.bbox).not.toBeNull();
    expect(doc.invoiceNumber.value).toBe('HR-2026-4410');
    expect(doc.date.value).toBe('2026-11-14');
    expect(doc.subtotalMinorUnits.value).toBe(1325);
    expect(doc.discountMinorUnits.value).toBe(125);
    expect(doc.taxMinorUnits.value).toBe(108);
    expect(doc.additionalChargesMinorUnits.value).toBe(150);
    expect(doc.totalMinorUnits.value).toBe(1458);
    expect(doc.lineItems).toHaveLength(2);
    expect(doc.lineItems[0]?.description).toBe('Oat Cortado');
    expect(doc.lineItems[0]?.quantity).toBe(2);
    expect(doc.lineItems[0]?.unitPriceMinorUnits).toBe(450);
    expect(doc.lineItems[0]?.totalMinorUnits).toBe(900);
  });

  it('handles multi-component INR GST invoices and DD/MM/YYYY dates cleanly', () => {
    const doc = extractStructuredDocument('doc-inr', INR_GST_INVOICE_WORDS);
    expect(doc.currency).toBe('INR');
    expect(doc.date.value).toBe('2026-11-19');
    expect(doc.subtotalMinorUnits.value).toBe(320000);
    expect(doc.taxComponents).toHaveLength(2);
    expect(doc.taxMinorUnits.value).toBe(57600);
    expect(doc.totalMinorUnits.value).toBe(377600);
  });

  it('handles European comma decimals and Japanese zero-decimal currencies', () => {
    const eu = extractStructuredDocument('doc-eu', EU_COMMA_DECIMAL_WORDS);
    expect(eu.currency).toBe('EUR');
    expect(eu.taxMinorUnits.value).toBe(466);
    expect(eu.totalMinorUnits.value).toBe(2916);

    const jpy = extractStructuredDocument('doc-jpy', JPY_ZERO_DECIMAL_WORDS);
    expect(jpy.currency).toBe('JPY');
    expect(jpy.currencyScale).toBe(0);
    expect(jpy.totalMinorUnits.value).toBe(1980);
  });

  it('falls back cleanly to raw text when bounding boxes are unavailable and marks missing fields', () => {
    const doc = extractStructuredDocument('doc-text', [], 'CORNER BAKERY\nTotal $8.40');
    expect(doc.merchant.value).toBe('CORNER BAKERY');
    expect(doc.totalMinorUnits.value).toBe(840);
    expect(doc.subtotalMinorUnits.source).toBe('missing');
    expect(doc.taxMinorUnits.source).toBe('missing');
    expect(doc.totalMinorUnits.bbox).toBeNull();
  });

  it('flags ambiguous slash dates while normalizing unambiguous ISO/named dates', () => {
    expect(parseDateString('2026-04-09').iso).toBe('2026-04-09');
    const ambiguous = parseDateString('04/05/2026');
    expect(ambiguous.iso).toBe('2026-04-05');
    expect(ambiguous.note).toMatch(/MM\/DD or DD\/MM/);
  });

  it('supports bounded Undo/Redo stacks accurately', () => {
    let hist = createUndoRedoState(10, 2);
    hist = pushHistory(hist, 20);
    hist = pushHistory(hist, 30);
    hist = pushHistory(hist, 40);
    expect(hist.past).toEqual([20, 30]); // capped at maxDepth = 2
    hist = undoHistory(hist);
    expect(hist.present).toBe(30);
    expect(hist.future).toEqual([40]);
    hist = redoHistory(hist);
    expect(hist.present).toBe(40);
    hist = undoHistory(hist);
    hist = pushHistory(hist, 99);
    expect(hist.future).toEqual([]);
  });
});
