import { describe, expect, it } from 'vitest';
import { findDuplicatesForAll } from '../domain/duplicateDetector';
import { extractStructuredDocument } from '../domain/structuredExtractor';
import { verifyExtractedDocument } from '../domain/verificationEngine';
import {
  buildOcrWordsFromLines,
  INR_GST_INVOICE_WORDS,
  US_CAFE_RECEIPT_WORDS,
} from './fixtures/receiptFixtures';

describe('verificationEngine (ALG-06 exact integer minor-unit audit)', () => {
  it('verifies balanced US cafe receipt with subtotal, discount, tax, service charge, and line items', () => {
    const doc = extractStructuredDocument('doc-us', US_CAFE_RECEIPT_WORDS);
    const summary = verifyExtractedDocument(doc);
    expect(summary.status).toBe('balanced');
    expect(summary.totalDiscrepancyMinorUnits).toBe(0);
    expect(summary.resolvedTaxMode).toBe('exclusive');
  });

  it('verifies multi-component INR GST invoice (CGST + SGST)', () => {
    const doc = extractStructuredDocument('doc-inr', INR_GST_INVOICE_WORDS);
    const summary = verifyExtractedDocument(doc);
    expect(summary.status).toBe('balanced');
    expect(summary.checks.some((c) => c.id === 'tax_components_sum' && c.status === 'pass')).toBe(true);
  });

  it('auto-detects tax-inclusive retail bills without false discrepancy', () => {
    const words = buildOcrWordsFromLines([
      { text: 'LONDON COFFEE', y: 0.08 },
      { text: 'Subtotal £10.00', y: 0.30 },
      { text: 'VAT 20% £1.67', y: 0.45 },
      { text: 'Total £10.00', y: 0.60 },
    ]);
    const doc = extractStructuredDocument('doc-uk', words);
    const autoSummary = verifyExtractedDocument(doc, { taxMode: 'auto' });
    expect(autoSummary.status).toBe('balanced');
    expect(autoSummary.resolvedTaxMode).toBe('inclusive');

    const strictExclusive = verifyExtractedDocument(doc, { taxMode: 'exclusive' });
    expect(strictExclusive.status).toBe('discrepancy');
  });

  it('flags exact minor-unit overcharge discrepancy clearly', () => {
    const doc = extractStructuredDocument('doc-overcharge', US_CAFE_RECEIPT_WORDS);
    doc.totalMinorUnits = {
      ...doc.totalMinorUnits,
      value: 1658, // $2.00 overcharge ($14.58 actual math vs $16.58 billed)
    };
    const summary = verifyExtractedDocument(doc);
    expect(summary.status).toBe('discrepancy');
    expect(summary.totalDiscrepancyMinorUnits).toBe(200);
    expect(summary.headline).toContain('+$2.00');
  });

  it('supports rounding tolerance and refund (credit note) math accurately', () => {
    const roundingDoc = extractStructuredDocument('doc-round', US_CAFE_RECEIPT_WORDS);
    roundingDoc.totalMinorUnits = {
      ...roundingDoc.totalMinorUnits,
      value: 1459, // +1 cent rounding
    };
    const roundSummary = verifyExtractedDocument(roundingDoc, { roundingToleranceMinorUnits: 1 });
    expect(roundSummary.status).toBe('balanced');
    expect(roundSummary.headline).toContain('rounding tolerance');

    const refundWords = buildOcrWordsFromLines([
      { text: 'ACME HARDWARE', y: 0.08 },
      { text: 'Subtotal -$50.00', y: 0.30 },
      { text: 'Tax -$4.00', y: 0.45 },
      { text: 'Total -$54.00', y: 0.60 },
    ]);
    const refundDoc = extractStructuredDocument('doc-refund', refundWords);
    const refundSummary = verifyExtractedDocument(refundDoc);
    expect(refundSummary.status).toBe('balanced');
    expect(refundSummary.totalDiscrepancyMinorUnits).toBe(0);
  });

  it('refuses to fabricate pass or fail when required fields are missing (insufficient_data)', () => {
    const doc = extractStructuredDocument('doc-missing', [], 'MYSTERY SHOP\nTotal $19.99');
    const summary = verifyExtractedDocument(doc);
    expect(summary.status).toBe('insufficient_data');
    expect(summary.missingRequiredFields).toContain('Subtotal or complete line items');
    expect(summary.checks.some((c) => c.id === 'grand_total_equation' && c.status === 'skipped')).toBe(
      true,
    );
  });

  it('detects cross-document duplicates across distinct image files via invoice# or merchant+date+total', () => {
    const docA = extractStructuredDocument('doc-a', US_CAFE_RECEIPT_WORDS);
    const docB = extractStructuredDocument('doc-b', US_CAFE_RECEIPT_WORDS);
    const dupes = findDuplicatesForAll([docA, docB], {
      'doc-a': 'cafe-photo-1.jpg',
      'doc-b': 'cafe-scan-2.png',
    });
    expect(dupes['doc-a']).toHaveLength(1);
    expect(dupes['doc-a']?.[0]?.strength).toBe('exact_invoice');
    expect(dupes['doc-a']?.[0]?.reason).toContain('cafe-scan-2.png');

    // Also catches same merchant + date + total when invoice numbers differ/missing
    const noInvA = {
      ...docA,
      documentId: 'doc-c',
      invoiceNumber: { ...docA.invoiceNumber, value: null },
    };
    const noInvB = {
      ...docB,
      documentId: 'doc-d',
      invoiceNumber: { ...docB.invoiceNumber, value: null },
    };
    const tupleDupes = findDuplicatesForAll([noInvA, noInvB], {
      'doc-c': 'scan1.png',
      'doc-d': 'scan2.png',
    });
    expect(tupleDupes['doc-c']?.[0]?.strength).toBe('likely_duplicate');
  });
});
