import { BookmarkPlus, Download, FileJson, FileSpreadsheet, Table2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  exportAuditToCsv,
  exportAuditToJson,
  type AuditExportRecord,
} from '../../domain/exportFormatter';
import {
  exportAuditToXlsxBytes,
  triggerBrowserDownload,
} from '../../services/excelExporter';

interface ExportActionsBarProps {
  records: AuditExportRecord[];
  historyConsentEnabled: boolean;
  onSaveCurrentToHistory?: () => Promise<void>;
}

export function ExportActionsBar({
  records,
  historyConsentEnabled,
  onSaveCurrentToHistory,
}: ExportActionsBarProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const disabled = records.length === 0;
  const stem =
    records.length === 1
      ? records[0]!.documentName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_')
      : `prooflens_audit_${records.length}_docs`;

  const handleCsv = () => {
    const csv = exportAuditToCsv(records);
    triggerBrowserDownload(`${stem}.csv`, csv, 'text/csv;charset=utf-8');
    setStatusMessage(`Exported ${records.length} record(s) as formula-safe CSV.`);
  };

  const handleXlsx = () => {
    const bytes = exportAuditToXlsxBytes(records);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    triggerBrowserDownload(
      `${stem}.xlsx`,
      buffer,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    setStatusMessage(`Exported ${records.length} record(s) as Excel (.xlsx) workbook.`);
  };

  const handleJson = () => {
    const json = exportAuditToJson(records);
    triggerBrowserDownload(`${stem}.json`, json, 'application/json;charset=utf-8');
    setStatusMessage(`Exported ${records.length} record(s) as structured JSON.`);
  };

  return (
    <div
      aria-label="Export audited results"
      className="rounded-xl border border-border bg-surface p-3 flex flex-col gap-2"
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
        <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span>Export verified results ({records.length} document{records.length === 1 ? '' : 's'})</span>
      </div>
      <p className="m-0 text-[11px] text-text-secondary">
        Untrusted OCR text is sanitized to block spreadsheet formula injection before download.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" disabled={disabled} onClick={handleCsv}>
          <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </Button>
        <Button variant="secondary" size="sm" disabled={disabled} onClick={handleXlsx}>
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export Excel (.xlsx)</span>
        </Button>
        <Button variant="secondary" size="sm" disabled={disabled} onClick={handleJson}>
          <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export JSON</span>
        </Button>
        {historyConsentEnabled && onSaveCurrentToHistory ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => {
              void onSaveCurrentToHistory();
              setStatusMessage('Saved current audit summary to local IndexedDB history.');
            }}
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save to history</span>
          </Button>
        ) : null}
      </div>

      {statusMessage ? (
        <p role="status" aria-live="polite" className="m-0 text-[11px] text-success">
          {statusMessage}
        </p>
      ) : null}
    </div>
  );
}
