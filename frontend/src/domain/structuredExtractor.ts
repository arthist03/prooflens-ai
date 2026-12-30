import type {
  ExtractedDocument,
  ExtractedField,
  LineItem,
} from './extractionSchema';
import {
  detectCurrencyFromText,
  getCurrencySpec,
  parseMoneyToMinorUnits,
} from './monetary';
import type { NormalizedBbox, OcrWordBox } from './ocrTypes';

export interface SpatialLine {
  yCenter: number;
  text: string;
  words: OcrWordBox[];
  bbox: NormalizedBbox;
  meanConfidence: number;
}

export function mergeBboxes(boxes: NormalizedBbox[]): NormalizedBbox | null {
  if (boxes.length === 0) return null;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  return {
    x: Number(minX.toFixed(4)),
    y: Number(minY.toFixed(4)),
    w: Number(Math.max(0, maxX - minX).toFixed(4)),
    h: Number(Math.max(0, maxY - minY).toFixed(4)),
  };
}

/**
 * ALG-04: Sweep-line spatial clustering in O(W log W) instead of O(W^2) pairwise overlap checks.
 */
export function groupWordsIntoSpatialLines(words: OcrWordBox[]): SpatialLine[] {
  if (words.length === 0) return [];

  const sortedByY = [...words].sort(
    (a, b) => a.bbox.y + a.bbox.h / 2 - (b.bbox.y + b.bbox.h / 2),
  );

  // Median word height determines line tolerance cleanly across receipt resolutions.
  const heights = sortedByY.map((w) => w.bbox.h).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] ?? 0.02;
  const tolerance = Math.max(0.004, medianH * 0.55);

  const clusters: OcrWordBox[][] = [];
  let currentCluster: OcrWordBox[] = [];
  let anchorY = 0;
  let clusterSumY = 0;

  for (const w of sortedByY) {
    const yc = w.bbox.y + w.bbox.h / 2;
    if (currentCluster.length === 0) {
      currentCluster.push(w);
      clusterSumY = yc;
      anchorY = yc;
    } else if (Math.abs(yc - anchorY) <= tolerance) {
      currentCluster.push(w);
      clusterSumY += yc;
      anchorY = clusterSumY / currentCluster.length;
    } else {
      clusters.push(currentCluster);
      currentCluster = [w];
      clusterSumY = yc;
      anchorY = yc;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  return clusters.map((cluster) => {
    const lineWords = [...cluster].sort((a, b) => a.bbox.x - b.bbox.x);
    const text = lineWords.map((w) => w.text).join(' ');
    const bbox = mergeBboxes(lineWords.map((w) => w.bbox)) ?? { x: 0, y: 0, w: 0, h: 0 };
    const meanConfidence = Number(
      (lineWords.reduce((acc, w) => acc + w.confidence, 0) / lineWords.length).toFixed(3),
    );
    return {
      yCenter: bbox.y + bbox.h / 2,
      text,
      words: lineWords,
      bbox,
      meanConfidence,
    };
  });
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export function parseDateString(raw: string): { iso: string | null; note?: string } {
  const isoMatch = raw.match(/\b(20\d{2}|19\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (y && m && d) {
      const mm = Number(m);
      const dd = Number(d);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        return { iso: `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}` };
      }
    }
  }

  const namedMonthMatch = raw.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(20\d{2}|19\d{2})\b/i,
  );
  if (namedMonthMatch) {
    const [, mon, day, year] = namedMonthMatch;
    const mm = mon ? MONTH_MAP[mon.toLowerCase()] : undefined;
    if (mm && day && year) {
      return { iso: `${year}-${mm}-${day.padStart(2, '0')}` };
    }
  }

  const slashMatch = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b/);
  if (slashMatch) {
    const [, p1, p2, yRaw] = slashMatch;
    if (p1 && p2 && yRaw) {
      const a = Number(p1);
      const b = Number(p2);
      const year = yRaw.length === 2 ? `20${yRaw}` : yRaw;
      if (a > 12 && b >= 1 && b <= 12) {
        return { iso: `${year}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}` };
      }
      if (b > 12 && a >= 1 && a <= 12) {
        return { iso: `${year}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}` };
      }
      if (a >= 1 && a <= 12 && b >= 1 && b <= 12) {
        return {
          iso: `${year}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`,
          note: 'Day/month order could be MM/DD or DD/MM; confirm format.',
        };
      }
    }
  }

  return { iso: null };
}

function missingField<T>(note?: string): ExtractedField<T> {
  return {
    value: null,
    rawText: '',
    confidence: 0,
    source: 'missing',
    editedByUser: false,
    bbox: null,
    ...(note ? { note } : {}),
  };
}

const MONEY_TOKEN_RE = /(?:\(?-?\s*(?:[$€£₹¥]|CA\$|A\$|Rs\.?|INR|USD|EUR|GBP|JPY)?\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,3})?\)?)/g;

function extractLastMoneyOnLine(
  lineText: string,
  scale: 0 | 2 | 3,
  requireCurrencyOrDecimal = false,
): { amount: number; raw: string } | null {
  const matches = lineText.match(MONEY_TOKEN_RE);
  if (!matches || matches.length === 0) return null;
  for (let i = matches.length - 1; i >= 0; i--) {
    const token = matches[i] ?? '';
    const hasCurrencyOrDecimal = /[.,$€£₹¥]|Rs|\b(?:INR|USD|EUR|GBP|JPY)\b/i.test(token);
    // Avoid mistaking standalone 4-digit years/IDs (or bare integers in line-item mode when scale > 0)
    if (scale > 0 && requireCurrencyOrDecimal && !hasCurrencyOrDecimal) {
      continue;
    }
    if (scale > 0 && !hasCurrencyOrDecimal && /^\d{4,}$/.test(token.trim())) {
      continue;
    }
    const parsed = parseMoneyToMinorUnits(token, scale);
    if (parsed !== null) {
      return { amount: parsed, raw: token.trim() };
    }
  }
  return null;
}

function fallbackTextToLines(fallbackText: string): SpatialLine[] {
  const rawLines = fallbackText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return rawLines.map((text, idx) => ({
    yCenter: rawLines.length > 1 ? idx / rawLines.length : 0,
    text,
    words: [],
    bbox: { x: 0, y: 0, w: 0, h: 0 },
    meanConfidence: 0.75,
  }));
}

export function extractStructuredDocument(
  documentId: string,
  words: OcrWordBox[],
  fallbackText = '',
): ExtractedDocument {
  const grouped = groupWordsIntoSpatialLines(words);
  const usingFallback = grouped.length === 0 && fallbackText.trim().length > 0;
  const lines = usingFallback ? fallbackTextToLines(fallbackText) : grouped;
  const fullText = lines.length > 0 ? lines.map((l) => l.text).join('\n') : fallbackText;
  const currency = detectCurrencyFromText(fullText);
  const spec = getCurrencySpec(currency);

  // 1. Merchant: top-most meaningful text line not starting with Date/Invoice/Receipt metadata
  let merchant: ExtractedField<string> = missingField('Merchant name could not be isolated.');
  for (const line of lines.slice(0, 5)) {
    const clean = line.text.trim();
    if (
      clean.length >= 3 &&
      !/^(date|inv|invoice|receipt|bill|tax|tel|phone|www\.|http)/i.test(clean) &&
      !/^\d+[-/]\d+[-/]\d+$/.test(clean)
    ) {
      merchant = {
        value: clean.replace(/\s*\(Synthetic\)$/i, '').trim(),
        rawText: clean,
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
      };
      break;
    }
  }

  // 2. Invoice / Receipt Number
  let invoiceNumber: ExtractedField<string> = missingField('No invoice or receipt number found.');
  for (const line of lines) {
    const m = line.text.match(
      /\b(?:inv(?:oice)?(?:\s*(?:no|num|#))?|receipt\s*#|bill\s*#|ref\s*#)[:\s#-]*([A-Z0-9][A-Z0-9-]{2,20})\b/i,
    );
    if (m?.[1]) {
      invoiceNumber = {
        value: m[1],
        rawText: m[0],
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
      };
      break;
    }
  }

  // 3. Date
  let dateField: ExtractedField<string> = missingField('No valid date detected.');
  for (const line of lines) {
    const parsed = parseDateString(line.text);
    if (parsed.iso) {
      dateField = {
        value: parsed.iso,
        rawText: line.text,
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
        ...(parsed.note ? { note: parsed.note } : {}),
      };
      break;
    }
  }

  // 4. Totals, Subtotal, Discounts, Multiple Tax Components, Service Charges & Line Items
  let subtotal: ExtractedField<number> = missingField('Subtotal not present.');
  let discount: ExtractedField<number> = missingField();
  let additionalCharges: ExtractedField<number> = missingField();
  let totalCandidate: { field: ExtractedField<number>; score: number } | null = null;
  const taxComponents: Array<{ label: string; amountMinorUnits: number; bbox: NormalizedBbox | null; confidence: number; raw: string }> = [];
  const lineItems: LineItem[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const text = line.text;
    const money = extractLastMoneyOnLine(text, spec.scale);
    if (!money) continue;

    const isTotalLine =
      /\b(grand\s*total|amount\s*due|balance\s*due|total\s*paid|total)\b/i.test(text) &&
      !/\bsub[-\s]?total\b/i.test(text) &&
      !/\bline\s*total\b/i.test(text);

    if (/\bsub[-\s]?total\b/i.test(text)) {
      subtotal = {
        value: money.amount,
        rawText: money.raw,
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
      };
      continue;
    }

    if (/\b(discount|coupon|promo|savings)\b/i.test(text)) {
      discount = {
        value: Math.abs(money.amount),
        rawText: money.raw,
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
      };
      continue;
    }

    if (/\b(service\s*charge|delivery\s*fee|tip|gratuity|shipping)\b/i.test(text)) {
      additionalCharges = {
        value: (additionalCharges.value ?? 0) + money.amount,
        rawText: additionalCharges.rawText ? `${additionalCharges.rawText}, ${money.raw}` : money.raw,
        confidence: line.meanConfidence,
        source: 'ocr',
        editedByUser: false,
        bbox: usingFallback ? null : line.bbox,
      };
      continue;
    }

    if (/\b(cgst|sgst|igst|gst|vat|hst|pst|sales\s*tax|tax)\b/i.test(text) && !isTotalLine) {
      taxComponents.push({
        label: text.replace(money.raw, '').trim() || 'Tax',
        amountMinorUnits: money.amount,
        bbox: usingFallback ? null : line.bbox,
        confidence: line.meanConfidence,
        raw: money.raw,
      });
      continue;
    }

    if (isTotalLine) {
      let score = line.yCenter * 2 + line.meanConfidence;
      if (/\b(grand\s*total|amount\s*due|balance\s*due)\b/i.test(text)) score += 1.5;
      if (!totalCandidate || score > totalCandidate.score) {
        totalCandidate = {
          score,
          field: {
            value: money.amount,
            rawText: money.raw,
            confidence: line.meanConfidence,
            source: 'ocr',
            editedByUser: false,
            bbox: usingFallback ? null : line.bbox,
          },
        };
      }
      continue;
    }

    // Otherwise treat non-summary middle lines with an explicit monetary token as a line item candidate
    const isMetadataLine =
      /^(date|inv|invoice|receipt|bill|ref|order|tel|phone|gstin|tax\s*id|cashier)\b/i.test(
        text.trim(),
      ) ||
      /\b(?:receipt|invoice|inv|bill|ref|order)\s*(?:no|num|#|:)/i.test(text) ||
      parseDateString(text).iso !== null;

    if (
      i > 0 &&
      !isMetadataLine &&
      !/\b(change|cash|visa|mastercard|card|tender)\b/i.test(text)
    ) {
      const itemMoney = extractLastMoneyOnLine(text, spec.scale, true);
      if (!itemMoney) continue;
      const qtyMatch = text.match(/^\s*(\d+)\s*[xX*]\s+(.+)/);
      const qty = qtyMatch?.[1] ? Number.parseInt(qtyMatch[1], 10) : 1;
      let descRaw = (qtyMatch?.[2] ?? text).replace(itemMoney.raw, '').trim();
      let explicitUnitPrice: number | null = null;
      const trailingUnit = extractLastMoneyOnLine(descRaw, spec.scale, true);
      if (trailingUnit && descRaw.endsWith(trailingUnit.raw)) {
        explicitUnitPrice = trailingUnit.amount;
        descRaw = descRaw.slice(0, descRaw.length - trailingUnit.raw.length).trim();
      }
      if (descRaw.length >= 2) {
        lineItems.push({
          id: `item_${i + 1}`,
          description: descRaw,
          quantity: qty,
          unitPriceMinorUnits:
            explicitUnitPrice ??
            (qty === 1 ? itemMoney.amount : Math.round(itemMoney.amount / Math.max(1, qty))),
          totalMinorUnits: itemMoney.amount,
          confidence: line.meanConfidence,
          bbox: usingFallback ? null : line.bbox,
          editedByUser: false,
        });
      }
    }
  }

  let tax: ExtractedField<number> = missingField('Tax amount not detected.');
  if (taxComponents.length > 0) {
    const sumTax = taxComponents.reduce((acc, c) => acc + c.amountMinorUnits, 0);
    const minConf = Math.min(...taxComponents.map((c) => c.confidence));
    const mergedBox = mergeBboxes(
      taxComponents.map((c) => c.bbox).filter((b): b is NormalizedBbox => b !== null),
    );
    tax = {
      value: sumTax,
      rawText: taxComponents.map((c) => c.raw).join(' + '),
      confidence: minConf,
      source: 'ocr',
      editedByUser: false,
      bbox: mergedBox,
    };
  }

  const total: ExtractedField<number> =
    totalCandidate?.field ?? missingField('Total amount could not be detected.');

  return {
    documentId,
    currency,
    currencyScale: spec.scale,
    merchant,
    invoiceNumber,
    date: dateField,
    subtotalMinorUnits: subtotal,
    discountMinorUnits: discount,
    taxMinorUnits: tax,
    additionalChargesMinorUnits: additionalCharges,
    totalMinorUnits: total,
    lineItems,
    taxComponents: taxComponents.map((c) => ({
      label: c.label,
      amountMinorUnits: c.amountMinorUnits,
      bbox: c.bbox,
    })),
  };
}
