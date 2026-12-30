import type { ExtractedDocument } from './extractionSchema';
import { formatMinorUnits } from './monetary';
import type { DuplicateMatch } from './verificationEngine';

function normalizeToken(raw: string | null | undefined): string {
  return (raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Cross-document duplicate detector across loaded queue items (catches re-scans or visually
 * distinct images of the same receipt/invoice using normalized invoice# and merchant+date+total indexes).
 */
export function findDuplicatesForAll(
  docs: ExtractedDocument[],
  labelsById: Record<string, string> = {},
): Record<string, DuplicateMatch[]> {
  const result: Record<string, DuplicateMatch[]> = {};
  for (const doc of docs) {
    result[doc.documentId] = [];
  }

  const byInvoiceKey = new Map<string, ExtractedDocument[]>();
  const byTupleKey = new Map<string, ExtractedDocument[]>();

  for (const doc of docs) {
    const merchantNorm = normalizeToken(doc.merchant.value);
    const invNorm = normalizeToken(doc.invoiceNumber.value);
    const dateNorm = normalizeToken(doc.date.value);
    const totalVal = doc.totalMinorUnits.value;

    if (invNorm.length >= 3 && merchantNorm.length >= 2) {
      const key = `${merchantNorm}|${invNorm}`;
      const bucket = byInvoiceKey.get(key) ?? [];
      bucket.push(doc);
      byInvoiceKey.set(key, bucket);
    }

    if (merchantNorm.length >= 2 && dateNorm.length === 8 && totalVal !== null) {
      const key = `${merchantNorm}|${dateNorm}|${doc.currency}|${totalVal}`;
      const bucket = byTupleKey.get(key) ?? [];
      bucket.push(doc);
      byTupleKey.set(key, bucket);
    }
  }

  const seenPairs = new Set<string>();

  for (const bucket of byInvoiceKey.values()) {
    if (bucket.length < 2) continue;
    for (const a of bucket) {
      for (const b of bucket) {
        if (a.documentId === b.documentId) continue;
        const pairKey = `${a.documentId}::${b.documentId}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        result[a.documentId]?.push({
          otherDocumentId: b.documentId,
          otherDocumentLabel: labelsById[b.documentId] ?? b.documentId,
          strength: 'exact_invoice',
          reason: `Same merchant and invoice number (${a.invoiceNumber.value}) as "${labelsById[b.documentId] ?? b.documentId}".`,
        });
      }
    }
  }

  for (const bucket of byTupleKey.values()) {
    if (bucket.length < 2) continue;
    for (const a of bucket) {
      for (const b of bucket) {
        if (a.documentId === b.documentId) continue;
        const pairKey = `${a.documentId}::${b.documentId}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        result[a.documentId]?.push({
          otherDocumentId: b.documentId,
          otherDocumentLabel: labelsById[b.documentId] ?? b.documentId,
          strength: 'likely_duplicate',
          reason: `Matches merchant (${a.merchant.value}), date (${a.date.value}), and total (${formatMinorUnits(a.totalMinorUnits.value, a.currency)}) of "${labelsById[b.documentId] ?? b.documentId}".`,
        });
      }
    }
  }

  return result;
}
