import { Database, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatMinorUnits, type CurrencyCode } from '../../domain/monetary';
import type { StoredAuditHistoryEntry } from '../../services/localHistoryStore';

interface LocalHistoryPanelProps {
  consentEnabled: boolean;
  entries: StoredAuditHistoryEntry[];
  wipeFeedback: string | null;
  onToggleConsent: (enabled: boolean) => void;
  onDeleteEntry: (id: string) => void;
  onClearAllData: () => void;
}

export function LocalHistoryPanel({
  consentEnabled,
  entries,
  wipeFeedback,
  onToggleConsent,
  onDeleteEntry,
  onClearAllData,
}: LocalHistoryPanelProps) {
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="m-0 text-sm font-semibold">Privacy & Local Browser History</h3>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={onClearAllData}
          aria-label="Clear all local data"
        >
          <Trash2 className="h-3.5 w-3.5 text-error" aria-hidden="true" />
          <span>Clear all local data</span>
        </Button>
      </div>

      <p className="m-0 text-xs text-text-secondary [text-wrap:pretty]">
        <ShieldCheck className="inline h-3.5 w-3.5 text-success mr-1 align-text-bottom" aria-hidden="true" />
        By default, documents are processed exclusively inside your browser tab with zero remote storage. Enable opt-in history only if you want audit summaries kept in local IndexedDB across refreshes.
      </p>

      <label
        data-tour-id="tour-history-switch"
        className="flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer"
      >
        <input
          type="checkbox"
          checked={consentEnabled}
          onChange={(e) => onToggleConsent(e.target.checked)}
        />
        <span>Opt in to save audit summaries locally in IndexedDB</span>
      </label>

      {wipeFeedback ? (
        <p role="status" aria-live="polite" className="m-0 text-xs text-success">
          {wipeFeedback}
        </p>
      ) : null}

      {consentEnabled ? (
        entries.length === 0 ? (
          <p className="m-0 text-xs text-text-secondary">
            No saved audit history yet. Run OCR on a document and click <strong>Save to history</strong>.
          </p>
        ) : (
          <ul className="m-0 list-none p-0 flex flex-col gap-1.5">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-text-primary">{entry.merchant}</span>
                  <span className="mx-1.5 text-text-secondary">·</span>
                  <span className="font-mono tabular-nums text-text-primary">
                    {entry.totalMinorUnits === null
                      ? 'Total missing'
                      : formatMinorUnits(entry.totalMinorUnits, entry.currency as CurrencyCode)}
                  </span>
                  <span className="ml-2 rounded bg-subtle px-1.5 py-0.5 text-[10px] uppercase text-text-secondary">
                    {entry.status}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Delete saved entry for ${entry.merchant}`}
                  onClick={() => onDeleteEntry(entry.id)}
                  className="rounded p-1 text-text-secondary hover:bg-subtle hover:text-error"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}
