import { FileText, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatFileSize } from '../../domain/fileValidation';
import type { QueuedDocument } from '../../domain/uploadQueue';

interface DocumentQueueBarProps {
  documents: QueuedDocument[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function DocumentQueueBar({
  documents,
  selectedId,
  onSelect,
  onRemove,
  onClearAll,
}: DocumentQueueBarProps) {
  if (documents.length === 0) return null;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <strong className="text-sm">Loaded documents ({documents.length})</strong>
        </div>
        <Button variant="secondary" size="sm" onClick={onClearAll}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Clear all</span>
        </Button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-2 list-none p-0 m-0" aria-label="Uploaded document queue">
        {documents.map((doc) => {
          const isSelected = doc.id === selectedId;
          return (
            <li
              key={doc.id}
              className={[
                'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors duration-300 ease-ease-craft',
                isSelected
                  ? 'border-primary bg-subtle font-semibold text-text-primary'
                  : 'border-border bg-canvas text-text-secondary',
              ].join(' ')}
            >
              <button
                type="button"
                onClick={() => onSelect(doc.id)}
                aria-current={isSelected ? 'true' : undefined}
                className="inline-flex items-center gap-2 bg-transparent border-0 p-0 text-left text-inherit font-inherit cursor-pointer min-h-[32px]"
              >
                {doc.kind === 'pdf' ? (
                  <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                )}
                <span className="max-w-[160px] truncate">{doc.name}</span>
                <span className="font-mono text-xs tabular-nums text-text-secondary">
                  {formatFileSize(doc.sizeBytes)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onRemove(doc.id)}
                aria-label={`Remove ${doc.name}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent bg-transparent text-text-secondary hover:bg-surface hover:text-error cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
