import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';
import { DocumentPreviewPane } from '../features/upload/DocumentPreviewPane';
import { DocumentQueueBar } from '../features/upload/DocumentQueueBar';
import { UploadDropzone } from '../features/upload/UploadDropzone';
import { useDocumentQueue } from '../hooks/useDocumentQueue';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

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
          You are currently offline. Local file validation, preview, rotation, and cropping continue to work inside your browser.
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
        selectedId={selectedDocument?.id ?? null}
        onSelect={selectById}
        onRemove={removeById}
        onClearAll={clearAll}
      />

      {!isLoadingFiles && selectedDocument ? (
        <DocumentPreviewPane
          document={selectedDocument}
          isBusy={isLoadingFiles}
          onRotate={rotateById}
          onApplyCrop={(id, rect) => {
            void applyCrop(id, rect);
          }}
          onResetEdits={resetEdits}
        />
      ) : null}

      {!isLoadingFiles && documents.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="m-0 text-sm font-medium text-text-primary">No documents loaded yet</p>
          <p className="m-0 mt-1 text-xs text-text-secondary">
            Upload a receipt image or PDF above, or click Try sample documents to test rotation, cropping, and queue controls.
          </p>
        </Card>
      ) : null}
    </div>
  );
}
