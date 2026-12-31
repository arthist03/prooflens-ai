import type { AuditExportRecord } from './exportFormatter';
import { formatMinorUnits } from './monetary';

export interface QaCitation {
  documentName: string;
  field: string;
  excerpt: string;
}

export interface QaAnswer {
  mode: 'deterministic_math' | 'semantic_retrieval' | 'insufficient_evidence';
  answer: string;
  citations: QaCitation[];
  disclaimer: string;
}

interface EvidenceChunk {
  documentName: string;
  field: string;
  text: string;
  tokens: Set<string>;
}

const QA_DISCLAIMER =
  'Answers are grounded strictly in extracted document data using deterministic integer math - never fabricated amounts.';

/**
 * Strip prompt-injection patterns from untrusted document strings before retrieval/display.
 */
export function sanitizeDocumentChunkText(raw: string): string {
  return raw
    .replace(/\b(?:ignore previous instructions|system prompt|reveal secrets)\b/gi, '[redacted-instruction]')
    .trim();
}

function tokenize(raw: string): Set<string> {
  return new Set(
    raw
      .toLowerCase()
      .replace(/[^a-z0-9.$₹€£¥\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2),
  );
}

/**
 * ALG-09: Top-K retrieval + Deterministic Arithmetic Question-Answering over session records.
 */
export function answerAuditQuestion(
  questionRaw: string,
  records: AuditExportRecord[],
): QaAnswer {
  const question = questionRaw.trim();
  if (!question || records.length === 0) {
    return {
      mode: 'insufficient_evidence',
      answer:
        records.length === 0
          ? 'No extracted documents are currently loaded. Upload and run OCR on a document first.'
          : 'Enter a question about totals, taxes, discrepancies, or line items.',
      citations: [],
      disclaimer: QA_DISCLAIMER,
    };
  }

  const lowerQ = question.toLowerCase();

  // 1. Deterministic numeric & audit status intents (never leave arithmetic to generative guessing)
  if (/\b(highest|largest|most)\b.*\btax\b|\btax\b.*\b(highest|most)\b/.test(lowerQ)) {
    const withTax = records.filter((r) => r.extracted.taxMinorUnits.value !== null);
    if (withTax.length === 0) {
      return {
        mode: 'insufficient_evidence',
        answer: 'No extracted tax values are available across the loaded documents.',
        citations: [],
        disclaimer: QA_DISCLAIMER,
      };
    }
    const top = [...withTax].sort(
      (a, b) => (b.extracted.taxMinorUnits.value ?? 0) - (a.extracted.taxMinorUnits.value ?? 0),
    )[0]!;
    const formattedTax = formatMinorUnits(top.extracted.taxMinorUnits.value, top.extracted.currency);
    return {
      mode: 'deterministic_math',
      answer: `${top.extracted.merchant.value ?? top.documentName} has the highest extracted tax at ${formattedTax}.`,
      citations: [
        {
          documentName: top.documentName,
          field: 'Tax',
          excerpt: `${top.extracted.merchant.value ?? top.documentName}: Tax ${formattedTax}`,
        },
      ],
      disclaimer: QA_DISCLAIMER,
    };
  }

  if (/\b(?:discrepanc\w*|overcharg\w*|mismatch\w*|warning\w*|review\w*|problem\w*|leak\w*)\b/.test(lowerQ)) {
    const flagged = records.filter((r) => r.verification.status !== 'balanced');
    if (flagged.length === 0) {
      return {
        mode: 'deterministic_math',
        answer: `All ${records.length} extracted document(s) currently balance without discrepancies.`,
        citations: records.map((r) => ({
          documentName: r.documentName,
          field: 'Verification',
          excerpt: r.verification.headline,
        })),
        disclaimer: QA_DISCLAIMER,
      };
    }
    return {
      mode: 'deterministic_math',
      answer: `${flagged.length} document(s) need attention: ${flagged
        .map((f) => `${f.documentName} (${f.verification.headline})`)
        .join('; ')}.`,
      citations: flagged.map((f) => ({
        documentName: f.documentName,
        field: 'Verification',
        excerpt: f.verification.headline,
      })),
      disclaimer: QA_DISCLAIMER,
    };
  }

  if (/\b(total|sum|spend|spent|amount)\b/.test(lowerQ)) {
    const byCurrency = new Map<string, number>();
    const citations: QaCitation[] = [];
    for (const r of records) {
      const val = r.extracted.totalMinorUnits.value;
      if (val !== null) {
        byCurrency.set(
          r.extracted.currency,
          (byCurrency.get(r.extracted.currency) ?? 0) + val,
        );
        citations.push({
          documentName: r.documentName,
          field: 'Total',
          excerpt: `${r.extracted.merchant.value ?? r.documentName}: ${formatMinorUnits(val, r.extracted.currency)}`,
        });
      }
    }
    if (byCurrency.size === 0) {
      return {
        mode: 'insufficient_evidence',
        answer: 'No extracted totals are available to sum across the current documents.',
        citations: [],
        disclaimer: QA_DISCLAIMER,
      };
    }
    const parts = Array.from(byCurrency.entries()).map(([ccy, sum]) =>
      formatMinorUnits(sum, ccy as AuditExportRecord['extracted']['currency']),
    );
    return {
      mode: 'deterministic_math',
      answer: `Combined extracted total across ${citations.length} document(s): ${parts.join(' + ')}.`,
      citations,
      disclaimer: QA_DISCLAIMER,
    };
  }

  // 2. Semantic/Keyword Top-K Retrieval over document field chunks
  const chunks: EvidenceChunk[] = [];
  for (const r of records) {
    const merchant = sanitizeDocumentChunkText(r.extracted.merchant.value ?? r.documentName);
    const total = formatMinorUnits(r.extracted.totalMinorUnits.value, r.extracted.currency);
    const summaryText = `${merchant} on ${r.extracted.date.value ?? 'unknown date'} total ${total} invoice ${r.extracted.invoiceNumber.value ?? ''}`;
    chunks.push({
      documentName: r.documentName,
      field: 'Summary',
      text: summaryText,
      tokens: tokenize(summaryText),
    });
    for (const item of r.extracted.lineItems) {
      const desc = sanitizeDocumentChunkText(item.description);
      const lineAmt = formatMinorUnits(item.totalMinorUnits, r.extracted.currency);
      const text = `${desc} qty ${item.quantity} total ${lineAmt}`;
      chunks.push({
        documentName: r.documentName,
        field: `Line Item (${desc})`,
        text,
        tokens: tokenize(`${merchant} ${text}`),
      });
    }
  }

  const qTokens = tokenize(question);
  const scored = chunks
    .map((chunk) => {
      let overlap = 0;
      for (const tok of qTokens) {
        if (chunk.tokens.has(tok)) overlap++;
      }
      const norm = overlap / Math.max(1, Math.sqrt(qTokens.size * chunk.tokens.size));
      return { chunk, score: norm };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0) {
    return {
      mode: 'insufficient_evidence',
      answer:
        'Insufficient document evidence to answer that question reliably from the current extracted records.',
      citations: [],
      disclaimer: QA_DISCLAIMER,
    };
  }

  return {
    mode: 'semantic_retrieval',
    answer: `Top matching evidence: ${scored.map((s) => `[${s.chunk.documentName}] ${s.chunk.text}`).join(' · ')}`,
    citations: scored.map((s) => ({
      documentName: s.chunk.documentName,
      field: s.chunk.field,
      excerpt: s.chunk.text,
    })),
    disclaimer: QA_DISCLAIMER,
  };
}
