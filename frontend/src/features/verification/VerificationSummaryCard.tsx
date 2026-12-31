import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { StatusBanner } from '../../components/ui/StatusBanner';
import type { ExtractedDocument } from '../../domain/extractionSchema';
import { formatMinorUnits } from '../../domain/monetary';
import type {
  TaxCalculationMode,
  VerificationSummary,
} from '../../domain/verificationEngine';

interface VerificationSummaryCardProps {
  summary: VerificationSummary;
  originalSnapshot: ExtractedDocument | null;
  currentDoc: ExtractedDocument;
  taxMode: TaxCalculationMode;
  onChangeTaxMode: (mode: TaxCalculationMode) => void;
  onConfirmReview: (confirmed: boolean, note?: string) => void;
}

export function VerificationSummaryCard({
  summary,
  originalSnapshot,
  currentDoc,
  taxMode,
  onChangeTaxMode,
  onConfirmReview,
}: VerificationSummaryCardProps) {
  const [noteDraft, setNoteDraft] = useState(summary.confirmationNote ?? '');

  const tone =
    summary.status === 'balanced'
      ? 'success'
      : summary.status === 'discrepancy'
        ? 'error'
        : 'warning';

  const originalTotal = originalSnapshot?.totalMinorUnits.value ?? null;
  const currentTotal = currentDoc.totalMinorUnits.value;
  const totalEdited =
    originalSnapshot !== null &&
    currentDoc.totalMinorUnits.editedByUser &&
    originalTotal !== currentTotal;

  return (
    <section
      aria-label="Arithmetic verification summary"
      className="rounded-xl border border-border bg-canvas p-3 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {summary.status === 'balanced' ? (
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          ) : summary.status === 'discrepancy' ? (
            <ShieldAlert className="h-4 w-4 text-error" aria-hidden="true" />
          ) : summary.status === 'insufficient_data' ? (
            <HelpCircle className="h-4 w-4 text-warning" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
          )}
          <h4 className="m-0 text-sm font-semibold">Expense Audit & Arithmetic Check</h4>
        </div>

        <label
          data-tour-id="tour-tax-rule-switch"
          className="flex items-center gap-1.5 text-xs text-text-secondary"
        >
          <span>Tax rule</span>
          <select
            aria-label="Tax calculation rule"
            value={taxMode}
            onChange={(e) => onChangeTaxMode(e.target.value as TaxCalculationMode)}
            className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-text-primary"
          >
            <option value="auto">Auto ({summary.resolvedTaxMode})</option>
            <option value="exclusive">Tax-exclusive</option>
            <option value="inclusive">Tax-inclusive</option>
          </select>
        </label>
      </div>

      <StatusBanner tone={tone} title={summary.headline}>
        {summary.disclaimer}
      </StatusBanner>

      {totalEdited ? (
        <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
          <span className="font-medium text-text-secondary">Original OCR total: </span>
          <span className="font-mono line-through text-text-secondary tabular-nums">
            {originalTotal === null ? 'Missing' : formatMinorUnits(originalTotal, currentDoc.currency)}
          </span>
          <span className="mx-1.5">→</span>
          <span className="font-medium text-primary">Corrected total: </span>
          <span className="font-mono font-semibold tabular-nums">
            {currentTotal === null ? 'Missing' : formatMinorUnits(currentTotal, currentDoc.currency)}
          </span>
        </div>
      ) : null}

      {summary.duplicates.length > 0 ? (
        <StatusBanner tone="error" title={`Potential duplicate document (${summary.duplicates.length})`}>
          <ul className="m-0 pl-4 text-xs">
            {summary.duplicates.map((dup) => (
              <li key={dup.otherDocumentId}>{dup.reason}</li>
            ))}
          </ul>
        </StatusBanner>
      ) : null}

      <ul className="m-0 flex flex-col gap-2 list-none p-0">
        {summary.checks.map((check) => (
          <li
            key={check.id}
            className="rounded-lg border border-border bg-surface p-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-text-primary">{check.label}</span>
              <span
                className={[
                  'rounded px-1.5 py-0.5 text-[11px] font-medium uppercase',
                  check.status === 'pass'
                    ? 'bg-success/15 text-success'
                    : check.status === 'fail'
                      ? 'bg-error/15 text-error'
                      : 'bg-warning/15 text-warning',
                ].join(' ')}
              >
                {check.status}
              </span>
            </div>
            <p className="m-0 mt-1 text-text-secondary">{check.explanation}</p>
            <p className="m-0 mt-1 font-mono text-[11px] text-text-secondary tabular-nums">
              {check.evidence}
            </p>
          </li>
        ))}
      </ul>

      {summary.status !== 'balanced' ? (
        <div className="rounded-lg border border-border bg-surface p-2.5 flex flex-col gap-2">
          <label htmlFor="audit-confirm-note" className="text-xs font-medium text-text-secondary">
            Human review note (optional)
          </label>
          <input
            id="audit-confirm-note"
            type="text"
            value={noteDraft}
            placeholder="e.g. Verified paper receipt - merchant rounded 1 cent"
            onChange={(e) => setNoteDraft(e.target.value)}
            className="w-full rounded border border-border bg-canvas px-2 py-1 text-xs text-text-primary"
          />
          <div className="flex flex-wrap gap-2">
            {!summary.confirmedByUser ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onConfirmReview(true, noteDraft)}
              >
                <span>Confirm despite warning</span>
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onConfirmReview(false, noteDraft)}
              >
                <span>Reopen audit warning</span>
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
