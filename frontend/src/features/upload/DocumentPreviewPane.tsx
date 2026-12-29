import { Crop, FileText, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { StatusBanner } from '../../components/ui/StatusBanner';
import {
  FULL_CROP_RECT,
  clampCropRect,
  formatFileSize,
  type CropRect,
} from '../../domain/fileValidation';
import type { QueuedDocument } from '../../domain/uploadQueue';

interface DocumentPreviewPaneProps {
  document: QueuedDocument;
  isBusy: boolean;
  onRotate: (id: string, delta: 90 | -90) => void;
  onApplyCrop: (id: string, rect: CropRect) => void;
  onResetEdits: (id: string) => void;
}

export function DocumentPreviewPane({
  document: doc,
  isBusy,
  onRotate,
  onApplyCrop,
  onResetEdits,
}: DocumentPreviewPaneProps) {
  const [cropMode, setCropMode] = useState(false);
  const [draftCrop, setDraftCrop] = useState<CropRect>(FULL_CROP_RECT);

  useEffect(() => {
    setCropMode(false);
    setDraftCrop({ ...FULL_CROP_RECT });
  }, [doc.id]);

  const updateCropField = (field: keyof CropRect, value: number) => {
    setDraftCrop((prev) => clampCropRect({ ...prev, [field]: value }));
  };

  const hasEdits =
    doc.rotationDeg !== 0 || doc.previewUrl !== doc.originalUrl;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-7 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="min-w-0">
            <h2 className="m-0 truncate text-base font-semibold">{doc.name}</h2>
            <p className="m-0 font-mono text-xs tabular-nums text-text-secondary">
              {doc.mime} · {formatFileSize(doc.sizeBytes)}
              {doc.widthPx && doc.heightPx ? ` · ${doc.widthPx} x ${doc.heightPx} px` : ''}
            </p>
          </div>

          {doc.kind === 'image' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy}
                onClick={() => onRotate(doc.id, -90)}
                aria-label="Rotate left 90 degrees"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>-90 deg</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy}
                onClick={() => onRotate(doc.id, 90)}
                aria-label="Rotate right 90 degrees"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>+90 deg</span>
              </Button>
              <Button
                variant={cropMode ? 'primary' : 'secondary'}
                size="sm"
                disabled={isBusy}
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
                  disabled={isBusy}
                  onClick={() => onResetEdits(doc.id)}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-border bg-subtle p-4">
          {doc.kind === 'image' ? (
            <div
              style={{ transform: `rotate(${doc.rotationDeg}deg)` }}
              className="relative inline-block max-w-full transition-transform duration-300 ease-ease-craft"
            >
              <img
                src={doc.previewUrl}
                alt={`Preview of ${doc.name}`}
                className="block max-h-[460px] max-w-full rounded object-contain"
              />
              {cropMode ? (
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
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="rounded-xl border border-border bg-surface p-4">
                <FileText className="h-10 w-10 text-primary" aria-hidden="true" />
              </div>
              <p className="m-0 text-sm font-semibold">{doc.name}</p>
              <p className="m-0 max-w-[360px] text-xs text-text-secondary">
                PDF signature verified locally ({formatFileSize(doc.sizeBytes)}). Page rasterization and OCR extraction run in the browser worker pipeline.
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
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold">Document inspection</h2>
          {doc.isSample ? (
            <span className="rounded-md border border-border bg-subtle px-2 py-0.5 font-mono text-xs text-text-secondary">
              Synthetic sample
            </span>
          ) : null}
        </div>

        <StatusBanner tone="success" title="File validated locally">
          Magic byte signature ({doc.mime}) and size checks passed inside your browser.
        </StatusBanner>

        <dl className="m-0 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border border-border bg-canvas p-3">
            <dt className="text-xs text-text-secondary">Rotation</dt>
            <dd className="m-0 mt-1 font-mono font-semibold tabular-nums">{doc.rotationDeg} deg</dd>
          </div>
          <div className="rounded-lg border border-border bg-canvas p-3">
            <dt className="text-xs text-text-secondary">Crop frame</dt>
            <dd className="m-0 mt-1 font-mono font-semibold tabular-nums">
              {doc.cropRect.widthPct}% x {doc.cropRect.heightPct}%
            </dd>
          </div>
        </dl>

        <StatusBanner tone="info" title="Ready for OCR extraction">
          Rotate or crop tilted edges above so text lines stay horizontal before running optical character recognition and arithmetic verification.
        </StatusBanner>
      </Card>
    </div>
  );
}
