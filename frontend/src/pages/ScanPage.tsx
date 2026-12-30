import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';
import type { AuditExportRecord } from '../domain/exportFormatter';
import type { NormalizedBbox } from '../domain/ocrTypes';
import { ExportActionsBar } from '../features/export/ExportActionsBar';
import { ExtractedFieldsPanel } from '../features/extraction/ExtractedFieldsPanel';
import { LocalHistoryPanel } from '../features/history/LocalHistoryPanel';
import { DocumentPreviewPane } from '../features/upload/DocumentPreviewPane';
import { DocumentQueueBar } from '../features/upload/DocumentQueueBar';
import { UploadDropzone } from '../features/upload/UploadDropzone';
import { VerificationSummaryCard } from '../features/verification/VerificationSummaryCard';
import { useDocumentQueue } from '../hooks/useDocumentQueue';
import { useExtractedDocument } from '../hooks/useExtractedDocument';
import { useOcrPipeline } from '../hooks/useOcrPipeline';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { triggerBrowserDownload } from '../services/excelExporter';
import { createSyntheticSampleFiles } from '../services/fileIngestion';
import {
  clearAllLocalData,
  deleteAuditHistoryEntry,
  getHistoryConsent,
  listAuditHistoryEntries,
  saveAuditHistoryEntry,
  setHistoryConsent,
  type StoredAuditHistoryEntry,
} from '../services/localHistoryStore';

export function ScanPage() {
  const isOnline = useOnlineStatus();
  const {
    documents,
    selectedDocument,
    isLoadingFiles,
    errors,
    notice,
    addFiles,
    loadSampleDocuments,
    removeById,
    clearAll,
    selectById,
    rotateById,
    applyCrop,
    resetEdits,
    dismissErrors,
  } = useDocumentQueue();

  const {
    status: ocrStatus,
    progress: ocrProgress,
    pages: ocrPages,
    comparison: ocrComparison,
    pdfPagePreviews,
    pdfTruncatedNotice,
    errorMessage: ocrError,
    runOcrOnDocument,
    compareOriginalVsPreprocessed,
    cancelOcr,
    clearOcr,
  } = useOcrPipeline();

  const selectedId = selectedDocument?.id ?? null;

  const documentLabelsById = useMemo(() => {
    const out: Record<string, string> = {};
    for (const d of documents) {
      out[d.id] = d.name;
    }
    return out;
  }, [documents]);

  const {
    extractedDoc,
    originalSnapshot,
    allAuditRecords,
    verificationSummary,
    taxMode,
    canUndo,
    canRedo,
    extractFromPages,
    updateTextField,
    updateMoneyField,
    updateCurrency,
    addLineItem,
    updateLineItem,
    removeLineItem,
    undo,
    redo,
    setTaxMode,
    setConfirmation,
    clearDocument,
    clearAllExtracted,
  } = useExtractedDocument(selectedId, documentLabelsById);

  const [highlightState, setHighlightState] = useState<{
    fieldKey: string | null;
    bbox: NormalizedBbox | null;
  }>({ fieldKey: null, bbox: null });

  const [historyConsent, setHistoryConsentState] = useState<boolean>(() => getHistoryConsent());
  const [historyEntries, setHistoryEntries] = useState<StoredAuditHistoryEntry[]>([]);
  const [wipeFeedback, setWipeFeedback] = useState<string | null>(null);

  const refreshHistoryEntries = useCallback(async () => {
    const entries = await listAuditHistoryEntries();
    setHistoryEntries(entries);
  }, []);

  useEffect(() => {
    if (historyConsent) {
      void refreshHistoryEntries();
    } else {
      setHistoryEntries([]);
    }
  }, [historyConsent, refreshHistoryEntries]);

  const currentAuditRecord: AuditExportRecord | null = useMemo(() => {
    if (!extractedDoc || !verificationSummary) return null;
    return {
      documentName: selectedDocument?.name ?? extractedDoc.documentId,
      extracted: extractedDoc,
      originalOcrTotalMinorUnits: originalSnapshot?.totalMinorUnits.value ?? null,
      verification: verificationSummary,
    };
  }, [extractedDoc, verificationSummary, selectedDocument, originalSnapshot]);

  const handleDownloadSample = useCallback(async () => {
    const samples = await createSyntheticSampleFiles();
    const first = samples[0];
    if (first) {
      triggerBrowserDownload(first.name, first, first.type || 'image/png');
    }
  }, []);

  useEffect(() => {
    clearOcr();
    setHighlightState({ fieldKey: null, bbox: null });
  }, [selectedId, clearOcr]);

  useEffect(() => {
    if (selectedId && ocrStatus === 'completed' && ocrPages.length > 0) {
      extractFromPages(selectedId, ocrPages);
    }
  }, [selectedId, ocrStatus, ocrPages, extractFromPages]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 pt-2">
        <h1 className="hero-gradient-text m-0 max-w-[680px] text-4xl font-semibold tracking-tight sm:text-5xl [text-wrap:balance]">
          Trust every number.
        </h1>
        <p className="m-0 max-w-[680px] text-base text-text-secondary [text-wrap:pretty]">
          Open source, privacy first AI Expense Auditor that helps individuals and businesses spot where money may be leaking across receipts, invoices, and bank statements.
        </p>
      </section>

      {!isOnline ? (
        <StatusBanner tone="warning" title="Offline mode active">
          You are currently offline. Local file validation, preview, rotation, cropping, and cached OCR models continue to work inside your browser.
        </StatusBanner>
      ) : null}

      <UploadDropzone
        isBusy={isLoadingFiles}
        onFilesSelected={(files) => {
          void addFiles(files, false);
        }}
        onLoadSamples={() => {
          void loadSampleDocuments();
        }}
        onDownloadSample={() => {
          void handleDownloadSample();
        }}
      />

      {errors.length > 0 ? (
        <StatusBanner tone="error" title="Some files could not be loaded">
          <ul className="m-0 pl-4">
            {errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
          <div className="mt-2">
            <Button variant="secondary" size="sm" onClick={dismissErrors}>
              Dismiss
            </Button>
          </div>
        </StatusBanner>
      ) : null}

      {notice ? (
        <StatusBanner tone="info" title="Queue update">
          {notice}
        </StatusBanner>
      ) : null}

      {isLoadingFiles ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Loading uploaded documents">
          <Card className="lg:col-span-7 p-4">
            <div className="h-6 w-48 rounded bg-subtle mb-4" />
            <div className="h-[320px] w-full rounded-xl bg-subtle" />
          </Card>
          <Card className="lg:col-span-5 p-4">
            <div className="h-6 w-40 rounded bg-subtle mb-4" />
            <div className="h-20 w-full rounded-xl bg-subtle mb-3" />
            <div className="h-16 w-full rounded-xl bg-subtle" />
          </Card>
        </div>
      ) : null}

      <DocumentQueueBar
        documents={documents}
        selectedId={selectedId}
        onSelect={selectById}
        onRemove={(id) => {
          if (id === selectedId) {
            cancelOcr();
          }
          clearDocument(id);
          removeById(id);
        }}
        onClearAll={() => {
          cancelOcr();
          clearOcr();
          clearAllExtracted();
          clearAll();
        }}
      />

      {!isLoadingFiles && selectedDocument ? (
        <DocumentPreviewPane
          document={selectedDocument}
          isBusy={isLoadingFiles}
          ocrStatus={ocrStatus}
          ocrProgress={ocrProgress}
          ocrPages={ocrPages}
          ocrComparison={ocrComparison}
          ocrError={ocrError}
          pdfPagePreviews={pdfPagePreviews}
          pdfTruncatedNotice={pdfTruncatedNotice}
          highlightedBbox={highlightState.bbox}
          highlightedLabel={highlightState.fieldKey}
          rightColumnExtras={
            extractedDoc ? (
              <ExtractedFieldsPanel
                extracted={extractedDoc}
                canUndo={canUndo}
                canRedo={canRedo}
                highlightedFieldKey={highlightState.fieldKey}
                onHighlightField={(fieldKey, bbox) => setHighlightState({ fieldKey, bbox })}
                onUpdateTextField={updateTextField}
                onUpdateMoneyField={updateMoneyField}
                onUpdateCurrency={updateCurrency}
                onAddLineItem={addLineItem}
                onUpdateLineItem={updateLineItem}
                onRemoveLineItem={removeLineItem}
                onUndo={undo}
                onRedo={redo}
                extrasAfterFields={
                  verificationSummary ? (
                    <div className="flex flex-col gap-3">
                      <VerificationSummaryCard
                        summary={verificationSummary}
                        originalSnapshot={originalSnapshot}
                        currentDoc={extractedDoc}
                        taxMode={taxMode}
                        onChangeTaxMode={setTaxMode}
                        onConfirmReview={setConfirmation}
                      />
                      <ExportActionsBar
                        records={
                          allAuditRecords.length > 0
                            ? allAuditRecords
                            : currentAuditRecord
                              ? [currentAuditRecord]
                              : []
                        }
                        historyConsentEnabled={historyConsent}
                        onSaveCurrentToHistory={
                          currentAuditRecord
                            ? async () => {
                                await saveAuditHistoryEntry(currentAuditRecord);
                                await refreshHistoryEntries();
                              }
                            : undefined
                        }
                      />
                    </div>
                  ) : null
                }
              />
            ) : null
          }
          onRotate={(id, delta) => {
            clearOcr();
            clearDocument(id);
            setHighlightState({ fieldKey: null, bbox: null });
            rotateById(id, delta);
          }}
          onApplyCrop={(id, rect) => {
            clearOcr();
            clearDocument(id);
            setHighlightState({ fieldKey: null, bbox: null });
            void applyCrop(id, rect);
          }}
          onResetEdits={(id) => {
            clearOcr();
            clearDocument(id);
            setHighlightState({ fieldKey: null, bbox: null });
            resetEdits(id);
          }}
          onRunOcr={(doc, method) => {
            void runOcrOnDocument(doc, method);
          }}
          onCompareOcr={(doc, method) => {
            void compareOriginalVsPreprocessed(doc, method);
          }}
          onCancelOcr={cancelOcr}
        />
      ) : null}

      {!isLoadingFiles && documents.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="m-0 text-sm font-medium text-text-primary">No documents loaded yet</p>
          <p className="m-0 mt-1 text-xs text-text-secondary">
            Upload a receipt image or PDF above, or click Try sample documents to test preprocessing, browser OCR, rotation, and cropping.
          </p>
        </Card>
      ) : null}

      <LocalHistoryPanel
        consentEnabled={historyConsent}
        entries={historyEntries}
        wipeFeedback={wipeFeedback}
        onToggleConsent={(enabled) => {
          setHistoryConsent(enabled);
          setHistoryConsentState(enabled);
          setWipeFeedback(
            enabled
              ? 'Opt-in local IndexedDB history enabled.'
              : 'Opt-in history paused. New audits will not be saved.',
          );
        }}
        onDeleteEntry={(id) => {
          void deleteAuditHistoryEntry(id).then(() => refreshHistoryEntries());
        }}
        onClearAllData={() => {
          cancelOcr();
          clearOcr();
          clearAllExtracted();
          clearAll();
          setHighlightState({ fieldKey: null, bbox: null });
          void clearAllLocalData().then(() => {
            setHistoryConsentState(false);
            setHistoryEntries([]);
            setWipeFeedback('All local IndexedDB history, consent, and active documents cleared.');
          });
        }}
      />
    </div>
  );
}
