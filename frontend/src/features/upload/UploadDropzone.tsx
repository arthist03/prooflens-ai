import { Camera, Download, FilePlus2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

interface UploadDropzoneProps {
  isBusy: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  onDownloadSample?: () => void;
}

export function UploadDropzone({
  isBusy,
  onFilesSelected,
  onLoadSamples,
  onDownloadSample,
}: UploadDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFallbackRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleDropzoneKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  const openCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      cameraFallbackRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError('Camera access was blocked or unavailable. Use file upload or mobile camera picker instead.');
      cameraFallbackRef.current?.click();
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera preview is not ready yet.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `camera_receipt_${Date.now()}.png`, { type: 'image/png' });
        onFilesSelected([file]);
        stopCameraStream();
        setCameraOpen(false);
      }
    }, 'image/png');
  };

  const closeCamera = () => {
    stopCameraStream();
    setCameraOpen(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="region"
        tabIndex={0}
        aria-label="Upload documents dropzone. Press Enter or Space to browse files."
        onKeyDown={handleDropzoneKeyDown}
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={[
          'rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors duration-300 ease-ease-craft',
          isDragging ? 'border-primary bg-subtle' : 'border-border bg-surface',
        ].join(' ')}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
          className="sr-only"
          aria-label="Choose receipt, invoice, or PDF files"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <input
          ref={cameraFallbackRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Capture photo from device camera"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className="mx-auto flex max-w-[560px] flex-col items-center gap-4">
          <div className="rounded-xl border border-border bg-subtle p-3">
            <FilePlus2 className="h-6 w-6 text-primary" aria-hidden="true" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              size="md"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              Upload documents
            </Button>

            <Button
              variant="secondary"
              size="md"
              disabled={isBusy}
              data-tour-id="tour-upload-samples"
              onClick={onLoadSamples}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Try sample documents</span>
            </Button>

            <Button
              variant="secondary"
              size="md"
              disabled={isBusy}
              onClick={openCamera}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Use camera</span>
            </Button>

            {onDownloadSample ? (
              <Button
                variant="secondary"
                size="md"
                disabled={isBusy}
                onClick={onDownloadSample}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download sample PNG</span>
              </Button>
            ) : null}
          </div>

          <p className="m-0 text-sm text-text-secondary">
            Drag and drop PNG, JPEG, WebP, or PDF files here (up to 10 MB per file, 20 files max).
          </p>

          <p className="m-0 inline-flex items-center gap-2 text-xs text-text-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>Documents stay inside your browser by default. Zero mandatory account or upload.</span>
          </p>
        </div>
      </div>

      {cameraError ? (
        <p role="status" className="m-0 text-xs text-warning">
          {cameraError}
        </p>
      ) : null}

      {cameraOpen ? (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 pb-3">
            <strong className="text-sm">Camera capture</strong>
            <Button variant="ghost" size="sm" onClick={closeCamera} aria-label="Close camera">
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close</span>
            </Button>
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-subtle">
            <video ref={videoRef} autoPlay playsInline className="max-h-[340px] w-full object-contain" />
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={closeCamera}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={captureCameraFrame}>
              Capture receipt
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
