import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Link2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';
import { useAuditSession } from '../context/useAuditSession';
import {
  inferCsvColumnMapping,
  mapCsvRowsToTransactions,
  parseRawCsv,
  type BankTransaction,
  type CsvColumnMapping,
} from '../domain/csvStatementParser';
import { formatMinorUnits } from '../domain/monetary';
import {
  exportReconciliationToCsv,
  extractedDocToReceiptInput,
  matchReconciliationBruteForce,
  matchReconciliationOptimized,
  type ReconciliationMatch,
  type ReconciliationReceiptInput,
  type ReconciliationResult,
} from '../domain/reconciliationEngine';
import { triggerBrowserDownload } from '../services/excelExporter';

const SAMPLE_BANK_CSV = [
  'Date,Description,Amount,Currency,Reference',
  '2026-11-12,GREENLEAF MARKET #104,42.80,USD,TX-9001',
  '2026-11-09,NORTHSTAR HARDWARE 882,129.38,USD,TX-9002',
  '2026-11-10,CLOUDDRIVE RECURRING FEE,19.99,USD,TX-9003',
].join('\r\n');

function buildDsaBenchLedger(count: number): {
  receipts: ReconciliationReceiptInput[];
  txs: BankTransaction[];
} {
  const receipts: ReconciliationReceiptInput[] = [];
  const txs: BankTransaction[] = [];
  for (let i = 0; i < count; i++) {
    const day = 1 + (i % 28);
    const dateIso = `2026-11-${String(day).padStart(2, '0')}`;
    const amt = 500 + ((i * 37) % 15000);
    const merch = `Vendor ${i % 60}`;
    receipts.push({
      documentId: `bench_r_${i}`,
      documentName: `receipt_${i}.png`,
      merchant: merch,
      dateIso,
      totalMinorUnits: amt,
      currency: 'USD',
    });
    txs.push({
      id: `bench_t_${i}`,
      rowIndex: i + 2,
      dateIso,
      dateEpochDay: 20757 + day,
      rawDate: dateIso,
      description: `POS ${merch} #${i}`,
      normalizedMerchant: merch.toLowerCase(),
      amountMinorUnits: amt,
      currency: 'USD',
      isRefund: false,
      reference: `REF${i}`,
    });
  }
  return { receipts, txs };
}

export function ReconcilePage() {
  const { extraction, queue } = useAuditSession();

  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvTextDraft, setCsvTextDraft] = useState('');
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [extraReceipts, setExtraReceipts] = useState<ReconciliationReceiptInput[]>([]);
  const [dateWindowDays, setDateWindowDays] = useState(5);
  const [amountTolCents, setAmountTolCents] = useState(0);
  const [manualConfirmedIds, setManualConfirmedIds] = useState<Record<string, string>>({});
  const [reconcileResult, setReconcileResult] = useState<ReconciliationResult | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [dsaBenchRows, setDsaBenchRows] = useState<
    Array<{ size: number; bruteForceMs: number; optimizedMs: number; matches: number }>
  >([]);

  const docLabels = useMemo(() => {
    const out: Record<string, string> = {};
    for (const d of queue.documents) out[d.id] = d.name;
    return out;
  }, [queue.documents]);

  const sessionReceipts = useMemo(() => {
    const list: ReconciliationReceiptInput[] = [];
    for (const doc of Object.values(extraction.allExtractedDocs)) {
      const converted = extractedDocToReceiptInput(
        doc,
        docLabels[doc.documentId] ?? doc.documentId,
      );
      if (converted) list.push(converted);
    }
    return [...list, ...extraReceipts];
  }, [extraction.allExtractedDocs, docLabels, extraReceipts]);

  const parsedImport = useMemo(() => {
    if (!mapping || csvRows.length === 0) return null;
    return mapCsvRowsToTransactions(csvRows, mapping);
  }, [csvRows, mapping]);

  const loadCsvContent = useCallback((text: string) => {
    setCsvError(null);
    const parsed = parseRawCsv(text);
    if (parsed.headers.length < 2 || parsed.rows.length === 0) {
      setCsvError('CSV must contain a header row and at least one transaction row.');
      return;
    }
    setCsvHeaders(parsed.headers);
    setCsvRows(parsed.rows);
    setMapping(inferCsvColumnMapping(parsed.headers));
    setReconcileResult(null);
    setManualConfirmedIds({});
  }, []);

  useEffect(() => {
    const onLoadSample = () => {
      setCsvTextDraft(SAMPLE_BANK_CSV);
      loadCsvContent(SAMPLE_BANK_CSV);
    };
    window.addEventListener('prooflens:load-sample-csv', onLoadSample);
    return () => window.removeEventListener('prooflens:load-sample-csv', onLoadSample);
  }, [loadCsvContent]);

  const handleCsvFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setCsvError('Statement CSV exceeds 10 MB browser limit.');
      return;
    }
    const text = await file.text();
    setCsvTextDraft(text);
    loadCsvContent(text);
  };

  const handleReceiptsJsonUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        documents?: Array<{
          document_id: string;
          document_name: string;
          extracted?: {
            merchant?: { value?: string | null };
            date?: { value?: string | null };
            totalMinorUnits?: { value?: number | null };
            currency?: ReconciliationReceiptInput['currency'];
          };
        }>;
      };
      const imported: ReconciliationReceiptInput[] = [];
      for (const d of parsed.documents ?? []) {
        const total = d.extracted?.totalMinorUnits?.value;
        if (typeof total === 'number') {
          imported.push({
            documentId: d.document_id,
            documentName: d.document_name,
            merchant: d.extracted?.merchant?.value ?? d.document_name,
            dateIso: d.extracted?.date?.value ?? null,
            totalMinorUnits: total,
            currency: d.extracted?.currency ?? 'USD',
          });
        }
      }
      if (imported.length === 0) {
        setCsvError('No receipts with valid totals found inside JSON export.');
        return;
      }
      setExtraReceipts((prev) => [...prev, ...imported]);
    } catch {
      setCsvError('Could not parse JSON receipt export.');
    }
  };

  const runMatching = () => {
    if (!parsedImport) return;
    const res = matchReconciliationOptimized(sessionReceipts, parsedImport.transactions, {
      dateWindowDays,
      amountToleranceMinorUnits: amountTolCents,
    });
    setReconcileResult(res);
  };

  const handleConfirmMatch = (match: ReconciliationMatch) => {
    setManualConfirmedIds((prev) => ({
      ...prev,
      [match.matchId]: match.transaction.id,
    }));
  };

  const handleSwapAmbiguous = (matchId: string, chosenTxId: string) => {
    if (!reconcileResult || !parsedImport) return;
    const txById = new Map(parsedImport.transactions.map((t) => [t.id, t]));
    const chosenTx = txById.get(chosenTxId);
    if (!chosenTx) return;
    setReconcileResult({
      ...reconcileResult,
      matches: reconcileResult.matches.map((m) =>
        m.matchId === matchId
          ? {
              ...m,
              transaction: chosenTx,
              status: 'manual_confirmed',
              reasons: [...m.reasons, 'Manually selected from candidate tie'],
            }
          : m,
      ),
    });
    setManualConfirmedIds((prev) => ({ ...prev, [matchId]: chosenTxId }));
  };

  const runDsaBenchmark = () => {
    const out: Array<{ size: number; bruteForceMs: number; optimizedMs: number; matches: number }> = [];
    for (const size of [10, 100, 1000, 3000]) {
      const { receipts, txs } = buildDsaBenchLedger(size);
      const bf = matchReconciliationBruteForce(receipts, txs, { dateWindowDays: 5, amountToleranceMinorUnits: 0 });
      const opt = matchReconciliationOptimized(receipts, txs, { dateWindowDays: 5, amountToleranceMinorUnits: 0 });
      out.push({
        size,
        bruteForceMs: bf.runtimeMs,
        optimizedMs: opt.runtimeMs,
        matches: opt.matches.length,
      });
    }
    setDsaBenchRows(out);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 pt-2">
        <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">Transaction reconciliation</h1>
        <p className="m-0 max-w-[700px] text-sm text-text-secondary [text-wrap:pretty]">
          Match audited receipts against bank or card statement CSVs locally inside your browser using 1-to-1 bipartite matching to surface unmatched charges and potential money leaks.
        </p>
      </section>

      {csvError ? (
        <StatusBanner tone="error" title="Import notice">
          {csvError}
        </StatusBanner>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-base font-semibold flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>1. Bank statement CSV</span>
            </h2>
            <Button
              variant="secondary"
              size="sm"
              data-tour-id="tour-reconcile-sample"
              onClick={() => {
                setCsvTextDraft(SAMPLE_BANK_CSV);
                loadCsvContent(SAMPLE_BANK_CSV);
              }}
            >
              <span>Load sample statement</span>
            </Button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium hover:border-primary">
            <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Upload bank CSV file</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              aria-label="Upload bank CSV file"
              onChange={(e) => {
                void handleCsvFileUpload(e);
              }}
            />
          </label>

          <textarea
            aria-label="Paste bank statement CSV"
            rows={4}
            placeholder="Or paste CSV rows here (Date,Description,Amount,Currency)"
            value={csvTextDraft}
            onChange={(e) => setCsvTextDraft(e.target.value)}
            className="w-full rounded-lg border border-border bg-canvas p-2 font-mono text-xs text-text-primary"
          />
          <div>
            <Button
              variant="secondary"
              size="sm"
              disabled={csvTextDraft.trim().length === 0}
              onClick={() => loadCsvContent(csvTextDraft)}
            >
              <span>Parse pasted CSV</span>
            </Button>
          </div>

          {mapping && csvHeaders.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-text-secondary font-medium">Date column</span>
                <select
                  aria-label="Date column"
                  value={mapping.dateCol}
                  onChange={(e) => setMapping({ ...mapping, dateCol: Number(e.target.value) })}
                  className="rounded border border-border bg-surface px-2 py-1"
                >
                  {csvHeaders.map((h, i) => (
                    <option key={`${h}_${i}`} value={i}>{h}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-text-secondary font-medium">Description column</span>
                <select
                  aria-label="Description column"
                  value={mapping.descriptionCol}
                  onChange={(e) => setMapping({ ...mapping, descriptionCol: Number(e.target.value) })}
                  className="rounded border border-border bg-surface px-2 py-1"
                >
                  {csvHeaders.map((h, i) => (
                    <option key={`${h}_${i}`} value={i}>{h}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-text-secondary font-medium">Amount column</span>
                <select
                  aria-label="Amount column"
                  value={mapping.amountCol ?? -1}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMapping({ ...mapping, amountCol: val === -1 ? null : val });
                  }}
                  className="rounded border border-border bg-surface px-2 py-1"
                >
                  <option value={-1}>Use Debit/Credit split</option>
                  {csvHeaders.map((h, i) => (
                    <option key={`${h}_${i}`} value={i}>{h}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-text-secondary font-medium">Currency column</span>
                <select
                  aria-label="Currency column"
                  value={mapping.currencyCol ?? -1}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMapping({ ...mapping, currencyCol: val === -1 ? null : val });
                  }}
                  className="rounded border border-border bg-surface px-2 py-1"
                >
                  <option value={-1}>Default ({mapping.defaultCurrency})</option>
                  {csvHeaders.map((h, i) => (
                    <option key={`${h}_${i}`} value={i}>{h}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {parsedImport ? (
            <p className="m-0 text-xs text-success font-medium">
              Parsed {parsedImport.transactions.length} transactions ({parsedImport.skippedRows.length} skipped).
            </p>
          ) : null}
        </Card>

        <Card className="lg:col-span-6 p-4 flex flex-col gap-3">
          <h2 className="m-0 text-base font-semibold flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>2. Audited receipts & matching options</span>
          </h2>

          {sessionReceipts.length === 0 ? (
            <StatusBanner tone="info" title="No audited receipts in session yet">
              Scan receipts on the <Link to="/" className="underline text-primary">Scan page</Link> (then click Run OCR) or import an exported ProofLens JSON report below.
            </StatusBanner>
          ) : (
            <ul className="m-0 list-none p-0 flex flex-col gap-1.5 max-h-[160px] overflow-y-auto">
              {sessionReceipts.map((r) => (
                <li
                  key={r.documentId}
                  className="flex items-center justify-between rounded border border-border bg-canvas px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-medium">{r.merchant}</span>
                  <span className="font-mono tabular-nums">
                    {r.dateIso ?? 'No date'} · {formatMinorUnits(r.totalMinorUnits, r.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium hover:border-primary">
            <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Import exported ProofLens JSON receipts</span>
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                void handleReceiptsJsonUpload(e);
              }}
            />
          </label>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-text-secondary">Date tolerance (days)</span>
              <input
                type="number"
                min={0}
                max={30}
                value={dateWindowDays}
                onChange={(e) => setDateWindowDays(Math.max(0, Number(e.target.value)))}
                className="rounded border border-border bg-canvas px-2 py-1 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-text-secondary">Amount tolerance (minor units)</span>
              <input
                type="number"
                min={0}
                max={10000}
                value={amountTolCents}
                onChange={(e) => setAmountTolCents(Math.max(0, Number(e.target.value)))}
                className="rounded border border-border bg-canvas px-2 py-1 font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="md"
              disabled={!parsedImport || parsedImport.transactions.length === 0 || sessionReceipts.length === 0}
              onClick={runMatching}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Run 1-to-1 reconciliation</span>
            </Button>

            {reconcileResult ? (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  const csv = exportReconciliationToCsv(reconcileResult);
                  triggerBrowserDownload('reconciliation_report.csv', csv, 'text/csv;charset=utf-8');
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export CSV</span>
              </Button>
            ) : null}
          </div>
        </Card>
      </div>

      {reconcileResult ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <Card className="p-3">
              <div className="text-text-secondary">Matched 1-to-1</div>
              <div className="mt-1 font-mono text-xl font-semibold text-success tabular-nums">
                {reconcileResult.matches.length}
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-text-secondary">Ambiguous ties</div>
              <div className="mt-1 font-mono text-xl font-semibold text-warning tabular-nums">
                {reconcileResult.matches.filter((m) => m.status === 'ambiguous').length}
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-text-secondary">Unmatched bank charges</div>
              <div className="mt-1 font-mono text-xl font-semibold text-error tabular-nums">
                {reconcileResult.unmatchedTransactions.length}
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-text-secondary">Runtime (Indexed + Hungarian)</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {reconcileResult.runtimeMs} ms
              </div>
            </Card>
          </div>

          {reconcileResult.matches.length > 0 ? (
            <Card className="p-4 flex flex-col gap-3">
              <h3 className="m-0 text-sm font-semibold">Proposed 1-to-1 Matches</h3>
              <ul className="m-0 list-none p-0 flex flex-col gap-2">
                {reconcileResult.matches.map((m) => {
                  const confirmed =
                    m.status === 'manual_confirmed' || manualConfirmedIds[m.matchId] === m.transaction.id;
                  return (
                    <li
                      key={m.matchId}
                      className="rounded-lg border border-border bg-canvas p-3 text-xs flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold">
                          {m.status === 'ambiguous' && !confirmed ? (
                            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                          )}
                          <span>
                            {m.receipt.merchant} ↔ {m.transaction.description}
                          </span>
                        </div>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatMinorUnits(m.transaction.amountMinorUnits, m.receipt.currency)} ·{' '}
                          {Math.round(m.confidence * 100)}% score
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {m.reasons.map((reason, idx) => (
                          <span
                            key={idx}
                            className="rounded bg-surface border border-border px-2 py-0.5 text-[11px] text-text-secondary"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>

                      {m.status === 'ambiguous' && !confirmed && m.alternatives.length > 1 ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-warning font-medium flex items-center gap-1">
                            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Tie detected - choose transaction:
                          </span>
                          {m.alternatives.slice(0, 3).map((alt) => (
                            <Button
                              key={alt.transactionId}
                              variant="secondary"
                              size="sm"
                              onClick={() => handleSwapAmbiguous(m.matchId, alt.transactionId)}
                            >
                              <span>
                                {alt.transactionId} ({Math.round(alt.score * 100)}%)
                              </span>
                            </Button>
                          ))}
                        </div>
                      ) : !confirmed ? (
                        <div>
                          <Button variant="secondary" size="sm" onClick={() => handleConfirmMatch(m)}>
                            <span>Confirm match</span>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-success font-medium">Confirmed by reviewer</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          {reconcileResult.unmatchedTransactions.length > 0 ? (
            <Card className="p-4 flex flex-col gap-2">
              <h3 className="m-0 text-sm font-semibold text-error">
                Unmatched Bank Transactions ({reconcileResult.unmatchedTransactions.length})
              </h3>
              <p className="m-0 text-xs text-text-secondary">
                Charges on your statement without a matching scanned receipt - review for forgotten subscriptions or missing documentation.
              </p>
              <ul className="m-0 list-none p-0 flex flex-col gap-1.5 text-xs">
                {reconcileResult.unmatchedTransactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between rounded border border-border bg-canvas px-3 py-2"
                  >
                    <span>
                      Row #{tx.rowIndex} · {tx.dateIso ?? tx.rawDate} · {tx.description}
                    </span>
                    <span className="font-mono font-semibold text-error tabular-nums">
                      {formatMinorUnits(tx.amountMinorUnits, tx.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {reconcileResult.splitHints.length > 0 ? (
            <StatusBanner tone="warning" title="Possible split payments detected">
              <ul className="m-0 pl-4 text-xs">
                {reconcileResult.splitHints.map((h) => (
                  <li key={h.receipt.documentId}>{h.reason}</li>
                ))}
              </ul>
            </StatusBanner>
          ) : null}
        </div>
      ) : null}

      <Card className="p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="m-0 text-sm font-semibold flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Algorithm Comparison Benchmark (Live in Browser)</span>
            </h3>
            <p className="m-0 text-xs text-text-secondary">
              Measure Brute Force O(R × T) vs Amount-Bucket Hash + Date Binary Search + Min-Heap + Hungarian 1-to-1 Matching (`ALG-07`) live inside this tab.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={runDsaBenchmark}>
            <span>Run live benchmark (10-3,000 rows)</span>
          </Button>
        </div>

        {dsaBenchRows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-border text-text-secondary">
                  <th className="py-1.5 pr-4">Pairs (R=T)</th>
                  <th className="py-1.5 pr-4">Brute Force (ms)</th>
                  <th className="py-1.5 pr-4">Indexed + Bipartite (ms)</th>
                  <th className="py-1.5">Matched Pairs</th>
                </tr>
              </thead>
              <tbody>
                {dsaBenchRows.map((row) => (
                  <tr key={row.size} className="border-b border-border">
                    <td className="py-1.5 pr-4">{row.size}</td>
                    <td className="py-1.5 pr-4">{row.bruteForceMs}</td>
                    <td className="py-1.5 pr-4 text-success font-semibold">{row.optimizedMs}</td>
                    <td className="py-1.5">{row.matches}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
