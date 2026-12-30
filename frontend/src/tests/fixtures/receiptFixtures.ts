import type { OcrWordBox } from '../../domain/ocrTypes';

/**
 * Helper to synthesize realistic OCR word boxes from line templates with exact normalized bboxes.
 */
export function buildOcrWordsFromLines(
  lines: Array<{ text: string; y: number; confidence?: number }>,
): OcrWordBox[] {
  const words: OcrWordBox[] = [];
  for (const line of lines) {
    const tokens = line.text.split(/\s+/).filter(Boolean);
    let cursorX = 0.08;
    const stepW = Math.min(0.14, 0.84 / Math.max(1, tokens.length));
    for (const token of tokens) {
      words.push({
        text: token,
        confidence: line.confidence ?? 0.94,
        bbox: {
          x: Number(cursorX.toFixed(4)),
          y: Number(line.y.toFixed(4)),
          w: Number(Math.max(0.03, stepW - 0.015).toFixed(4)),
          h: 0.028,
        },
      });
      cursorX += stepW;
    }
  }
  return words;
}

export const US_CAFE_RECEIPT_WORDS = buildOcrWordsFromLines([
  { text: 'HARBOR ROASTERS CAFE', y: 0.06, confidence: 0.97 },
  { text: 'Receipt # HR-2026-4410', y: 0.12, confidence: 0.93 },
  { text: 'Date: Nov 14, 2026', y: 0.17, confidence: 0.95 },
  { text: '2 x Oat Cortado $4.50 $9.00', y: 0.28, confidence: 0.92 },
  { text: '1 x Almond Croissant $4.25 $4.25', y: 0.34, confidence: 0.91 },
  { text: 'Subtotal $13.25', y: 0.46, confidence: 0.95 },
  { text: 'Coupon DISCOUNT -$1.25', y: 0.52, confidence: 0.90 },
  { text: 'Sales Tax $1.08', y: 0.58, confidence: 0.94 },
  { text: 'Service Charge $1.50', y: 0.64, confidence: 0.89 },
  { text: 'Grand Total $14.58', y: 0.72, confidence: 0.98 },
]);

export const INR_GST_INVOICE_WORDS = buildOcrWordsFromLines([
  { text: 'BENGALURU CLOUD OFFICE SUPPLIES', y: 0.07 },
  { text: 'Invoice No: INV-88412', y: 0.14 },
  { text: 'Date: 19/11/2026', y: 0.20 },
  { text: 'Ergonomic Keyboard Rs. 3,200.00', y: 0.32 },
  { text: 'Subtotal ₹3,200.00', y: 0.44 },
  { text: 'CGST 9% ₹288.00', y: 0.52 },
  { text: 'SGST 9% ₹288.00', y: 0.58 },
  { text: 'Amount Due ₹3,776.00', y: 0.68 },
]);

export const EU_COMMA_DECIMAL_WORDS = buildOcrWordsFromLines([
  { text: 'BERLIN BISTRO GMBH', y: 0.08 },
  { text: 'Invoice # DE-902', y: 0.15 },
  { text: '2026-11-22', y: 0.21 },
  { text: 'Lunch Menu EUR 24,50', y: 0.34 },
  { text: 'VAT 19% €4,66', y: 0.45 },
  { text: 'Total €29,16', y: 0.56 },
]);

export const JPY_ZERO_DECIMAL_WORDS = buildOcrWordsFromLines([
  { text: 'TOKYO STATIONERY CO', y: 0.09 },
  { text: 'Ref # JP-301', y: 0.16 },
  { text: '2026-12-01', y: 0.22 },
  { text: 'Fountain Ink ¥1,800', y: 0.35 },
  { text: 'Subtotal ¥1,800', y: 0.46 },
  { text: 'Tax ¥180', y: 0.53 },
  { text: 'Total ¥1,980', y: 0.62 },
]);
