import type { ExtractedDocument } from './extractionSchema';
import { formatMinorUnits, type CurrencyCode } from './monetary';

export type TaxCalculationMode = 'auto' | 'exclusive' | 'inclusive';

export type VerificationOverallStatus =
  | 'balanced'
  | 'discrepancy'
  | 'insufficient_data'
  | 'confirmed_with_warnings';

export type CheckStatus = 'pass' | 'warning' | 'fail' | 'skipped';

export interface VerificationCheck {
  id: string;
  label: string;
  status: CheckStatus;
  expectedMinorUnits: number | null;
  actualMinorUnits: number | null;
  discrepancyMinorUnits: number | null;
  explanation: string;
  evidence: string;
}

export interface DuplicateMatch {
  otherDocumentId: string;
  otherDocumentLabel?: string;
  reason: string;
  strength: 'exact_invoice' | 'likely_duplicate';
}

export interface VerificationSummary {
  documentId: string;
  currency: CurrencyCode;
  status: VerificationOverallStatus;
  resolvedTaxMode: 'exclusive' | 'inclusive';
  totalDiscrepancyMinorUnits: number | null;
  headline: string;
  checks: VerificationCheck[];
  missingRequiredFields: string[];
  duplicates: DuplicateMatch[];
  confirmedByUser: boolean;
  confirmationNote: string | null;
  disclaimer: string;
}

export interface VerifyDocumentOptions {
  taxMode?: TaxCalculationMode;
  roundingToleranceMinorUnits?: number;
  confirmedByUser?: boolean;
  confirmationNote?: string | null;
  duplicates?: DuplicateMatch[];
}

export const AUDIT_DISCLAIMER =
  'Arithmetic verification assists human review and highlights potential billing discrepancies. It does not certify legal validity, tax compliance, or document authenticity.';

export function verifyExtractedDocument(
  doc: ExtractedDocument,
  options: VerifyDocumentOptions = {},
): VerificationSummary {
  const taxMode = options.taxMode ?? 'auto';
  const tolerance = Math.max(0, options.roundingToleranceMinorUnits ?? 1);
  const confirmedByUser = options.confirmedByUser ?? false;
  const confirmationNote = options.confirmationNote?.trim() || null;
  const duplicates = options.duplicates ?? [];

  const fmt = (val: number | null) =>
    val === null ? 'N/A' : formatMinorUnits(val, doc.currency);

  const checks: VerificationCheck[] = [];
  const missingRequiredFields: string[] = [];

  if (doc.totalMinorUnits.value === null) {
    missingRequiredFields.push('Total amount');
  }

  // 1. Line item math: quantity * unitPrice === total (when both present)
  if (doc.lineItems.length > 0) {
    for (const item of doc.lineItems) {
      if (item.unitPriceMinorUnits !== null && item.totalMinorUnits !== null && item.quantity > 0) {
        const expectedLine = item.quantity * item.unitPriceMinorUnits;
        const delta = item.totalMinorUnits - expectedLine;
        const absDelta = Math.abs(delta);
        const pass = absDelta <= tolerance;
        if (!pass) {
          checks.push({
            id: `line_${item.id}`,
            label: `Line item: ${item.description}`,
            status: 'fail',
            expectedMinorUnits: expectedLine,
            actualMinorUnits: item.totalMinorUnits,
            discrepancyMinorUnits: delta,
            explanation:
              delta > 0
                ? `Charged ${fmt(absDelta)} more than ${item.quantity} × ${fmt(item.unitPriceMinorUnits)}.`
                : `Charged ${fmt(absDelta)} less than ${item.quantity} × ${fmt(item.unitPriceMinorUnits)}.`,
            evidence: `${item.quantity} × ${fmt(item.unitPriceMinorUnits)} = ${fmt(expectedLine)} vs ${fmt(item.totalMinorUnits)}`,
          });
        }
      }
    }

    // 2. Sum of line items vs subtotal (if subtotal present)
    const itemTotals = doc.lineItems
      .map((i) => i.totalMinorUnits)
      .filter((v): v is number => v !== null);
    if (itemTotals.length === doc.lineItems.length && itemTotals.length > 0) {
      const itemsSum = itemTotals.reduce((acc, v) => acc + v, 0);
      if (doc.subtotalMinorUnits.value !== null) {
        const delta = doc.subtotalMinorUnits.value - itemsSum;
        const absDelta = Math.abs(delta);
        checks.push({
          id: 'line_items_subtotal',
          label: 'Line items sum vs Subtotal',
          status: absDelta === 0 ? 'pass' : absDelta <= tolerance ? 'warning' : 'fail',
          expectedMinorUnits: itemsSum,
          actualMinorUnits: doc.subtotalMinorUnits.value,
          discrepancyMinorUnits: delta,
          explanation:
            absDelta === 0
              ? 'Line item totals match the extracted subtotal exactly.'
              : absDelta <= tolerance
                ? `Minor rounding difference of ${fmt(absDelta)} between line items and subtotal.`
                : delta > 0
                  ? `Subtotal is ${fmt(absDelta)} higher than the sum of listed line items.`
                  : `Subtotal is ${fmt(absDelta)} lower than the sum of listed line items.`,
          evidence: `Sum(${itemTotals.length} items) = ${fmt(itemsSum)} vs Subtotal ${fmt(doc.subtotalMinorUnits.value)}`,
        });
      }
    }
  }

  // 3. Multi-component tax consistency check (e.g., CGST + SGST vs Total Tax)
  if (doc.taxComponents.length > 1 && doc.taxMinorUnits.value !== null) {
    const sumComp = doc.taxComponents.reduce((acc, c) => acc + c.amountMinorUnits, 0);
    const delta = doc.taxMinorUnits.value - sumComp;
    const absDelta = Math.abs(delta);
    checks.push({
      id: 'tax_components_sum',
      label: 'Tax components vs Total tax',
      status: absDelta === 0 ? 'pass' : absDelta <= tolerance ? 'warning' : 'fail',
      expectedMinorUnits: sumComp,
      actualMinorUnits: doc.taxMinorUnits.value,
      discrepancyMinorUnits: delta,
      explanation:
        absDelta === 0
          ? 'Detected tax components sum cleanly to total tax.'
          : `Tax breakdown (${doc.taxComponents.length} parts) differs from total tax by ${fmt(absDelta)}.`,
      evidence: `${doc.taxComponents.map((c) => `${c.label} ${fmt(c.amountMinorUnits)}`).join(' + ')} = ${fmt(sumComp)} vs ${fmt(doc.taxMinorUnits.value)}`,
    });
  }

  // 4. Grand Total Equation Check: determine base amount (subtotal OR sum of line items)
  const lineItemsComplete =
    doc.lineItems.length > 0 && doc.lineItems.every((i) => i.totalMinorUnits !== null);
  const baseSubtotal =
    doc.subtotalMinorUnits.value ??
    (lineItemsComplete
      ? doc.lineItems.reduce((acc, i) => acc + (i.totalMinorUnits ?? 0), 0)
      : null);

  const isRefund =
    (doc.totalMinorUnits.value !== null && doc.totalMinorUnits.value < 0) ||
    (baseSubtotal !== null && baseSubtotal < 0);

  if (baseSubtotal === null) {
    missingRequiredFields.push('Subtotal or complete line items');
  }

  const discountVal = Math.abs(doc.discountMinorUnits.value ?? 0);
  const signedDiscount = isRefund ? -discountVal : discountVal;
  const taxVal = doc.taxMinorUnits.value ?? 0;
  const chargesVal = doc.additionalChargesMinorUnits.value ?? 0;
  const actualTotal = doc.totalMinorUnits.value;

  let resolvedTaxMode: 'exclusive' | 'inclusive' =
    taxMode === 'inclusive' ? 'inclusive' : 'exclusive';
  let totalDiscrepancy: number | null = null;

  if (baseSubtotal !== null && actualTotal !== null) {
    const exclusiveExpected = baseSubtotal - signedDiscount + taxVal + chargesVal;
    const inclusiveExpected = baseSubtotal - signedDiscount + chargesVal;

    if (taxMode === 'auto') {
      const exclDiff = Math.abs(actualTotal - exclusiveExpected);
      const inclDiff = Math.abs(actualTotal - inclusiveExpected);
      if (taxVal !== 0 && inclDiff <= tolerance && exclDiff > tolerance) {
        resolvedTaxMode = 'inclusive';
      } else {
        resolvedTaxMode = 'exclusive';
      }
    }

    const expectedTotal =
      resolvedTaxMode === 'inclusive' ? inclusiveExpected : exclusiveExpected;
    const delta = actualTotal - expectedTotal;
    const absDelta = Math.abs(delta);
    totalDiscrepancy = delta;

    // Guard against missing tax: only declare balanced/discrepancy if tax is either 0/present or line items + subtotal are insufficient
    const checkStatus: CheckStatus =
      absDelta === 0 ? 'pass' : absDelta <= tolerance ? 'warning' : 'fail';

    const modeExplanation =
      resolvedTaxMode === 'inclusive'
        ? 'Evaluated as tax-inclusive (tax already inside subtotal/items).'
        : 'Evaluated as tax-exclusive (Subtotal - Discount + Tax + Charges = Total).';

    checks.push({
      id: 'grand_total_equation',
      label: 'Document total equation',
      status: checkStatus,
      expectedMinorUnits: expectedTotal,
      actualMinorUnits: actualTotal,
      discrepancyMinorUnits: delta,
      explanation:
        absDelta === 0
          ? `Total matches exact arithmetic. ${modeExplanation}`
          : absDelta <= tolerance
            ? `Total differs by ${fmt(absDelta)} (within rounding tolerance). ${modeExplanation}`
            : delta > 0
              ? `Potential overcharge of ${fmt(absDelta)}: document total exceeds calculated sum. ${modeExplanation}`
              : `Document total is ${fmt(absDelta)} lower than calculated sum. ${modeExplanation}`,
      evidence:
        resolvedTaxMode === 'inclusive'
          ? `Base ${fmt(baseSubtotal)} - Discount ${fmt(signedDiscount)} + Charges ${fmt(chargesVal)} = ${fmt(expectedTotal)} vs Total ${fmt(actualTotal)}`
          : `Base ${fmt(baseSubtotal)} - Discount ${fmt(signedDiscount)} + Tax ${fmt(taxVal)} + Charges ${fmt(chargesVal)} = ${fmt(expectedTotal)} vs Total ${fmt(actualTotal)}`,
    });
  } else {
    checks.push({
      id: 'grand_total_equation',
      label: 'Document total equation',
      status: 'skipped',
      expectedMinorUnits: null,
      actualMinorUnits: actualTotal,
      discrepancyMinorUnits: null,
      explanation: `Insufficient data to verify arithmetic (${missingRequiredFields.join(', ')} missing).`,
      evidence: 'Skipped arithmetic check rather than guessing missing fields.',
    });
  }

  // 5. Missing currency warning is informational; currency mismatch / ambiguity check
  if (doc.date.note) {
    checks.push({
      id: 'date_format_ambiguity',
      label: 'Date ambiguity check',
      status: 'warning',
      expectedMinorUnits: null,
      actualMinorUnits: null,
      discrepancyMinorUnits: null,
      explanation: doc.date.note,
      evidence: `Raw date: ${doc.date.rawText || doc.date.value || 'Unknown'}`,
    });
  }

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasSkippedCore = baseSubtotal === null || actualTotal === null;

  let status: VerificationOverallStatus;
  let headline: string;

  if (hasFail || duplicates.length > 0) {
    if (confirmedByUser) {
      status = 'confirmed_with_warnings';
      headline = 'Warnings acknowledged by human reviewer';
    } else {
      status = 'discrepancy';
      headline = hasFail
        ? totalDiscrepancy !== null && totalDiscrepancy > tolerance
          ? `Discrepancy found: +${fmt(totalDiscrepancy)} above calculated total`
          : 'Arithmetic discrepancy detected'
        : 'Potential duplicate document detected';
    }
  } else if (hasSkippedCore) {
    status = confirmedByUser ? 'confirmed_with_warnings' : 'insufficient_data';
    headline = confirmedByUser
      ? 'Reviewed manually with incomplete fields'
      : `Insufficient data to audit (${missingRequiredFields.join(', ')} missing)`;
  } else {
    status = 'balanced';
    headline =
      totalDiscrepancy !== null && totalDiscrepancy !== 0
        ? `Balanced within ${fmt(Math.abs(totalDiscrepancy))} rounding tolerance`
        : 'All extracted totals balance to the penny';
  }

  return {
    documentId: doc.documentId,
    currency: doc.currency,
    status,
    resolvedTaxMode,
    totalDiscrepancyMinorUnits: totalDiscrepancy,
    headline,
    checks,
    missingRequiredFields,
    duplicates,
    confirmedByUser,
    confirmationNote,
    disclaimer: AUDIT_DISCLAIMER,
  };
}
