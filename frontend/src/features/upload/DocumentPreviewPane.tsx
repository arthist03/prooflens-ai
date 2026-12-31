import {
  Crop,
  Eye,
  FileText,
  GitCompare,
  Play,
  RotateCcw,
  RotateCw,
  Undo2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { StatusBanner } from '../../components/ui/StatusBanner';
import {
  FULL_CROP_RECT,
  clampCropRect,
  formatFileSize,
  type CropRect,
} from '../../domain/fileValidation';
import type { ThresholdMethod } from '../../domain/imageProcessing';
import type {
  NormalizedBbox,
  OcrComparisonSummary,
  OcrPageResult,
  OcrProgressEvent,
} from '../../domain/ocrTypes';
import type { QueuedDocument } from '../../domain/uploadQueue';
import type { OcrPipelineStatus } from '../../hooks/useOcrPipeline';

interface DocumentPreviewPaneProps {
  document: QueuedDocument;
  isBusy: boolean;
  ocrStatus: OcrPipelineStatus;
  ocrProgress: OcrProgressEvent | null;
  ocrPages: OcrPageResult[];
  ocrComparison: OcrComparisonSummary | null;
  ocrError: string | null;
  pdfPagePreviews: Array<{ pageNumber: number; url: string }>;
  pdfTruncatedNotice: string | null;
  highlightedBbox?: NormalizedBbox | null;
  highlightedLabel?: string | null;
  rightColumnExtras?: ReactNode;
  onRotate: (id: string, delta: 90 | -90) => void;
  onApplyCrop: (id: string, rect: CropRect) => void;
  onResetEdits: (id: string) => void;
  onRunOcr: (doc: QueuedDocument, method: ThresholdMethod) => void;
  onCompareOcr: (doc: QueuedDocument, method: ThresholdMethod) => void;
  onCancelOcr: () => void;
}

export function DocumentPreviewPane({
  document: doc,
  isBusy,
  ocrStatus,
  ocrProgress,
  ocrPages,
  ocrComparison,
  ocrError,
  pdfPagePreviews,
  pdfTruncatedNotice,
  highlightedBbox,
  highlightedLabel,
  rightColumnExtras,
  onRotate,
  onApplyCrop,
  onResetEdits,
  onRunOcr,
  onCompareOcr,
  onCancelOcr,
}: DocumentPreviewPaneProps) {
  const [cropMode, setCropMode] = useState(false);
  const [draftCrop, setDraftCrop] = useState<CropRect>(FULL_CROP_RECT);
  const [thresholdMethod, setThresholdMethod] = useState<ThresholdMethod>('adaptive');
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [showPreprocessedPreview, setShowPreprocessedPreview] = useState(false);
  const [showWordBoxes, setShowWordBoxes] = useState(true);
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);

  useEffect(() => {
    setCropMode(false);
    setDraftCrop({ ...FULL_CROP_RECT });
    setActivePageIndex(0);
    setShowPreprocessedPreview(false);
    setActiveWordIdx(null);
  }, [doc.id]);

  useEffect(() => {
    if (ocrStatus === 'completed' && doc.rotationDeg !== 0) {
      setShowPreprocessedPreview(true);
    }
  }, [ocrStatus, doc.rotationDeg]);

  const activeOcrPage = ocrPages[activePageIndex] ?? ocrPages[0] ?? null;
  const activePdfPreview = pdfPagePreviews[activePageIndex] ?? pdfPagePreviews[0] ?? null;

  const updateCropField = (field: keyof CropRect, value: number) => {
    setDraftCrop((prev) => clampCropRect({ ...prev, [field]: value }));
  };

  const hasEdits = doc.rotationDeg !== 0 || doc.previewUrl !== doc.originalUrl;
  const isOcrRunning = ocrStatus === 'running';

  const displayedImageUrl =
    showPreprocessedPreview && activeOcrPage?.processedPreviewUrl
      ? activeOcrPage.processedPreviewUrl
      : doc.kind === 'pdf' && activePdfPreview
        ? activePdfPreview.url
        : doc.previewUrl;

  const qualityBannerTone =
    activeOcrPage?.quality.rating === 'good'
      ? 'success'
      : activeOcrPage?.quality.rating === 'fair'
        ? 'warning'
        : 'error';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-7 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="min-w-0">
            <h2 className="m-0 truncate text-base font-semibold">{doc.name}</h2>
            <p className="m-0 font-mono text-xs tabular-nums text-text-secondary">
              {doc.mime} · {formatFileSize(doc.sizeBytes)}
              {doc.widthPx && doc.heightPx ? ` · ${doc.widthPx} x ${doc.heightPx} px` : ''}
              {doc.kind === 'image' ? ` · ${doc.rotationDeg} deg` : ''}
            </p>
          </div>

          {doc.kind === 'image' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy || isOcrRunning}
                onClick={() => onRotate(doc.id, -90)}
                aria-label="Rotate left 90 degrees"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>-90 deg</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy || isOcrRunning}
                onClick={() => onRotate(doc.id, 90)}
                aria-label="Rotate right 90 degrees"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>+90 deg</span>
              </Button>
              <Button
                variant={cropMode ? 'primary' : 'secondary'}
                size="sm"
                disabled={isBusy || isOcrRunning}
                onClick={() => setCropMode((prev) => !prev)}
                aria-pressed={cropMode}
              >
                <Crop className="h-4 w-4" aria-hidden="true" />
                <span>Crop</span>
              </Button>
              {hasEdits ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isBusy || isOcrRunning}
                  onClick={() => onResetEdits(doc.id)}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {ocrPages.length > 1 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {ocrPages.map((p, idx) => (
              <Button
                key={p.pageNumber}
                variant={idx === activePageIndex ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  setActivePageIndex(idx);
                  setActiveWordIdx(null);
                }}
              >
                Page {p.pageNumber}
              </Button>
            ))}
          </div>
        ) : null}

        {activeOcrPage ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {activeOcrPage.processedPreviewUrl ? (
              <Button
                variant={showPreprocessedPreview ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowPreprocessedPreview((prev) => !prev)}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>{showPreprocessedPreview ? 'Viewing preprocessed CV' : 'View preprocessed CV'}</span>
              </Button>
            ) : null}
            {activeOcrPage.words.length > 0 ? (
              <Button
                variant={showWordBoxes ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowWordBoxes((prev) => !prev)}
              >
                <span>{showWordBoxes ? 'Hide word boxes' : 'Show word boxes'}</span>
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-border bg-subtle p-4">
          {doc.kind === 'image' || activePdfPreview ? (
            <div
              style={
                !showPreprocessedPreview && doc.kind === 'image'
                  ? { transform: `rotate(${doc.rotationDeg}deg)` }
                  : undefined
              }
              className="relative inline-block max-w-full transition-transform duration-300 ease-ease-craft"
            >
              <img
                src={displayedImageUrl}
                alt={`Preview of ${doc.name}`}
                className="block max-h-[460px] max-w-full rounded object-contain"
              />
              {cropMode && doc.kind === 'image' && !showPreprocessedPreview ? (
                <div
                  aria-label="Crop selection overlay"
                  className="pointer-events-none absolute border-2 border-primary bg-primary/15"
                  style={{
                    left: `${draftCrop.xPct}%`,
                    top: `${draftCrop.yPct}%`,
                    width: `${draftCrop.widthPct}%`,
                    height: `${draftCrop.heightPct}%`,
                  }}
                />
              ) : null}

              {showWordBoxes &&
              activeOcrPage &&
              !cropMode &&
              (showPreprocessedPreview || doc.rotationDeg === 0)
                ? activeOcrPage.words.slice(0, 250).map((word, idx) => (
                    <button
                      key={`${word.text}_${idx}`}
                      type="button"
                      title={`${word.text} (${Math.round(word.confidence * 100)}%)`}
                      aria-label={`Word ${word.text}, confidence ${Math.round(word.confidence * 100)} percent`}
                      onClick={() => setActiveWordIdx(idx)}
                      style={{
                        left: `${word.bbox.x * 100}%`,
                        top: `${word.bbox.y * 100}%`,
                        width: `${Math.max(0.5, word.bbox.w * 100)}%`,
                        height: `${Math.max(0.5, word.bbox.h * 100)}%`,
                      }}
                      className={[
                        'absolute border p-0 bg-transparent cursor-pointer',
                        activeWordIdx === idx
                          ? 'border-2 border-error bg-error/20'
                          : word.confidence < 0.7
                            ? 'border-warning bg-warning/10'
                            : 'border-primary/60 bg-primary/10',
                      ].join(' ')}
                    />
                  ))
                : null}

              {highlightedBbox &&
              !cropMode &&
              (showPreprocessedPreview || doc.rotationDeg === 0) ? (
                <div
                  role="region"
                  aria-label={`Source highlight for ${highlightedLabel ?? 'selected field'}`}
                  className="pointer-events-none absolute rounded border-2 border-warning bg-warning/25 ring-2 ring-warning/40 transition-all duration-300 ease-ease-craft"
                  style={{
                    left: `${highlightedBbox.x * 100}%`,
                    top: `${highlightedBbox.y * 100}%`,
                    width: `${Math.max(1.5, highlightedBbox.w * 100)}%`,
                    height: `${Math.max(1.5, highlightedBbox.h * 100)}%`,
                  }}
                />
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="rounded-xl border border-border bg-surface p-4">
                <FileText className="h-10 w-10 text-primary" aria-hidden="true" />
              </div>
              <p className="m-0 text-sm font-semibold">{doc.name}</p>
              <p className="m-0 max-w-[360px] text-xs text-text-secondary">
                PDF signature verified locally ({formatFileSize(doc.sizeBytes)}). Click Run OCR to rasterize pages and extract text inside your browser.
              </p>
            </div>
          )}
        </div>

        {cropMode && doc.kind === 'image' ? (
          <div className="mt-4 rounded-xl border border-border bg-canvas p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
                <span>Left ({draftCrop.xPct}%)</span>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={draftCrop.xPct}
                  onChange={(e) => updateCropField('xPct', Number(e.target.value))}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
                <span>Top ({draftCrop.yPct}%)</span>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={draftCrop.yPct}
                  onChange={(e) => updateCropField('yPct', Number(e.target.value))}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
                <span>Width ({draftCrop.widthPct}%)</span>
                <input
                  type="range"
                  min={10}
                  max={100 - draftCrop.xPct}
                  value={draftCrop.widthPct}
                  onChange={(e) => updateCropField('widthPct', Number(e.target.value))}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
                <span>Height ({draftCrop.heightPct}%)</span>
                <input
                  type="range"
                  min={10}
                  max={100 - draftCrop.yPct}
                  value={draftCrop.heightPct}
                  onChange={(e) => updateCropField('heightPct', Number(e.target.value))}
                />
              </label>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setCropMode(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  onApplyCrop(doc.id, draftCrop);
                  setCropMode(false);
                }}
              >
                Apply crop
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card className="lg:col-span-5 p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold">OCR and image quality</h2>
          {doc.isSample ? (
            <span className="rounded-md border border-border bg-subtle px-2 py-0.5 font-mono text-xs text-text-secondary">
              Synthetic sample
            </span>
          ) : null}
        </div>

        <div
          data-tour-id="tour-ocr-controls"
          className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="thresholdSelect" className="text-xs font-medium text-text-secondary">
              Threshold method
            </label>
            <select
              id="thresholdSelect"
              value={thresholdMethod}
              disabled={isOcrRunning}
              onChange={(e) => setThresholdMethod(e.target.value as ThresholdMethod)}
              className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-text-primary"
            >
              <option value="adaptive">Adaptive (Integral Mean)</option>
              <option value="otsu">Global Otsu</option>
            </select>
          </div>

          {ocrStatus === 'idle' && ocrPages.length === 0 ? (
            <p className="m-0 text-xs text-text-secondary">
              Click <strong>Run OCR</strong> below to read text, check math, and highlight sources.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={isBusy || isOcrRunning}
              onClick={() => onRunOcr(doc, thresholdMethod)}
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{isOcrRunning ? 'Running OCR...' : 'Run OCR'}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={isBusy || isOcrRunning}
              onClick={() => onCompareOcr(doc, thresholdMethod)}
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>Compare original vs CV</span>
            </Button>

            {isOcrRunning ? (
              <Button variant="secondary" size="sm" onClick={onCancelOcr}>
                <XCircle className="h-4 w-4 text-error" aria-hidden="true" />
                <span>Cancel</span>
              </Button>
            ) : null}
          </div>
        </div>

        {isOcrRunning && ocrProgress ? (
          <div role="status" className="rounded-xl border border-border bg-canvas p-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>
                Page {ocrProgress.pageNumber}/{ocrProgress.totalPages} · {ocrProgress.stage.replace('_', ' ')}
              </span>
              <span className="font-mono tabular-nums">{ocrProgress.progressPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full bg-primary transition-all duration-300 ease-ease-craft"
                style={{ width: `${ocrProgress.progressPct}%` }}
              />
            </div>
          </div>
        ) : null}

        {ocrStatus === 'cancelled' ? (
          <StatusBanner tone="warning" title="OCR cancelled">
            The background worker was terminated cleanly. Your document stays loaded if you want to run OCR again.
          </StatusBanner>
        ) : null}

        {ocrError ? (
          <StatusBanner tone="error" title="OCR failed">
            {ocrError}
          </StatusBanner>
        ) : null}

        {pdfTruncatedNotice ? (
          <StatusBanner tone="warning" title="Page limit applied">
            {pdfTruncatedNotice}
          </StatusBanner>
        ) : null}

        {activeOcrPage ? (
          <>
            <StatusBanner
              tone={qualityBannerTone}
              title={`Image quality: ${activeOcrPage.quality.rating.toUpperCase()}`}
            >
              <div className="font-mono text-xs tabular-nums">
                Brightness {activeOcrPage.quality.meanBrightness} · Contrast {activeOcrPage.quality.contrastStdDev} · Sharpness {activeOcrPage.quality.laplacianVariance}
              </div>
              {activeOcrPage.quality.warnings.length > 0 ? (
                <ul className="m-0 mt-1 pl-4 text-xs">
                  {activeOcrPage.quality.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              ) : null}
            </StatusBanner>

            <dl className="m-0 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-border bg-canvas p-2.5">
                <dt className="text-text-secondary">Confidence</dt>
                <dd className="m-0 mt-1 font-mono font-semibold tabular-nums">
                  {Math.round(activeOcrPage.meanConfidence * 100)}%
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-canvas p-2.5">
                <dt className="text-text-secondary">Words</dt>
                <dd className="m-0 mt-1 font-mono font-semibold tabular-nums">
                  {activeOcrPage.words.length}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-canvas p-2.5">
                <dt className="text-text-secondary">CV + OCR</dt>
                <dd className="m-0 mt-1 font-mono font-semibold tabular-nums">
                  {Math.round(activeOcrPage.preprocessMs + activeOcrPage.ocrMs)} ms
                </dd>
              </div>
            </dl>

            {ocrComparison ? (
              <div className="rounded-xl border border-border bg-canvas p-3 text-xs">
                <p className="m-0 font-semibold">Original vs Preprocessed Comparison</p>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono tabular-nums">
                  <div className="rounded border border-border bg-surface p-2">
                    <div className="text-text-secondary">Original</div>
                    <div>Conf: {Math.round(ocrComparison.original.meanConfidence * 100)}%</div>
                    <div>Words: {ocrComparison.original.words.length}</div>
                    <div>Time: {Math.round(ocrComparison.original.ocrMs)} ms</div>
                  </div>
                  <div className="rounded border border-primary bg-surface p-2">
                    <div className="text-primary font-semibold">Preprocessed ({ocrComparison.preprocessed.thresholdMethod})</div>
                    <div>Conf: {Math.round(ocrComparison.preprocessed.meanConfidence * 100)}%</div>
                    <div>Words: {ocrComparison.preprocessed.words.length}</div>
                    <div>Time: {Math.round(ocrComparison.preprocessed.preprocessMs + ocrComparison.preprocessed.ocrMs)} ms</div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeWordIdx !== null && activeOcrPage.words[activeWordIdx] ? (
              <div className="rounded-lg border border-primary bg-canvas px-3 py-2 text-xs">
                Selected word: <strong className="font-mono">{activeOcrPage.words[activeWordIdx]?.text}</strong>{' '}
                ({Math.round((activeOcrPage.words[activeWordIdx]?.confidence ?? 0) * 100)}% conf)
              </div>
            ) : null}

            <details className="rounded-lg border border-border bg-canvas p-2.5">
              <summary className="cursor-pointer text-xs font-medium text-text-secondary">
                Raw OCR text (Page {activeOcrPage.pageNumber})
              </summary>
              <textarea
                id="rawOcrOutput"
                readOnly
                aria-label={`Extracted OCR text (Page ${activeOcrPage.pageNumber})`}
                rows={6}
                value={activeOcrPage.text || '(No readable text detected on this page)'}
                className="mt-2 w-full rounded-lg border border-border bg-surface p-2 font-mono text-xs text-text-primary"
              />
            </details>
          </>
        ) : (
          <StatusBanner tone="info" title="File validated locally">
            Magic byte signature ({doc.mime}) passed. Click <strong>Run OCR</strong> to analyze image sharpness, preprocess shadows, and extract word coordinates inside a Web Worker.
          </StatusBanner>
        )}

        {rightColumnExtras}
      </Card>
    </div>
  );
}
