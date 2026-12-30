import type { ThresholdMethod } from '../domain/imageProcessing';
import type { OcrPageResult, OcrProgressEvent } from '../domain/ocrTypes';
import type { OcrWorkerRequest, OcrWorkerResponse } from '../workers/ocr.worker';

export class OcrCancelledError extends Error {
  constructor() {
    super('OCR processing was cancelled.');
    this.name = 'OcrCancelledError';
  }
}

export interface RunOcrPageParams {
  jobId: string;
  pageNumber: number;
  totalPages: number;
  rgbaBuffer: ArrayBuffer;
  width: number;
  height: number;
  mode: 'preprocessed' | 'original';
  thresholdMethod: ThresholdMethod;
  returnProcessedImage?: boolean;
  onProgress?: (event: OcrProgressEvent) => void;
}

const IDLE_WORKER_TIMEOUT_MS = 60_000;

/**
 * Bounded Web Worker manager with deterministic cancellation and idle WASM memory release.
 */
export class OcrWorkerClient {
  private worker: Worker | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private rejectActive: ((reason?: unknown) => void) | null = null;

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleCleanup(): void {
    this.clearIdleTimer();
    this.idleTimer = setTimeout(() => {
      this.terminate();
    }, IDLE_WORKER_TIMEOUT_MS);
  }

  private getOrCreateWorker(): Worker {
    this.clearIdleTimer();
    if (!this.worker) {
      this.worker = new Worker(new URL('../workers/ocr.worker.ts', import.meta.url), {
        type: 'module',
      });
    }
    return this.worker;
  }

  public runPage(params: RunOcrPageParams): Promise<OcrPageResult> {
    if (this.rejectActive) {
      this.cancelActiveJob();
    }

    const worker = this.getOrCreateWorker();

    return new Promise<OcrPageResult>((resolve, reject) => {
      this.rejectActive = reject;

      const cleanupListeners = () => {
        worker.onmessage = null;
        worker.onerror = null;
        this.rejectActive = null;
        this.scheduleIdleCleanup();
      };

      worker.onmessage = (event: MessageEvent<OcrWorkerResponse>) => {
        const msg = event.data;
        if (msg.jobId !== params.jobId) return;

        if (msg.type === 'progress') {
          params.onProgress?.({
            jobId: msg.jobId,
            stage: msg.stage,
            progressPct: msg.progressPct,
            pageNumber: msg.pageNumber,
            totalPages: msg.totalPages,
          });
          return;
        }

        if (msg.type === 'error') {
          cleanupListeners();
          reject(new Error(msg.message));
          return;
        }

        let processedPreviewUrl: string | undefined;
        if (msg.processedPngBuffer) {
          const blob = new Blob([msg.processedPngBuffer], { type: 'image/png' });
          processedPreviewUrl = URL.createObjectURL(blob);
        }

        cleanupListeners();
        resolve({
          pageNumber: msg.pageNumber,
          mode: msg.mode,
          thresholdMethod: msg.thresholdMethod,
          text: msg.text,
          meanConfidence: msg.meanConfidence,
          words: msg.words,
          quality: msg.quality,
          preprocessMs: msg.preprocessMs,
          ocrMs: msg.ocrMs,
          ...(processedPreviewUrl ? { processedPreviewUrl } : {}),
        });
      };

      worker.onerror = (err) => {
        cleanupListeners();
        this.terminate();
        reject(new Error(err.message || 'OCR Web Worker crashed unexpectedly.'));
      };

      const request: OcrWorkerRequest = {
        jobId: params.jobId,
        pageNumber: params.pageNumber,
        totalPages: params.totalPages,
        rgbaBuffer: params.rgbaBuffer,
        width: params.width,
        height: params.height,
        mode: params.mode,
        thresholdMethod: params.thresholdMethod,
        returnProcessedImage: params.returnProcessedImage,
      };
      worker.postMessage(request, [params.rgbaBuffer]);
    });
  }

  public cancelActiveJob(): void {
    const rejectPending = this.rejectActive;
    this.rejectActive = null;
    this.terminate();
    if (rejectPending) {
      rejectPending(new OcrCancelledError());
    }
  }

  public terminate(): void {
    this.clearIdleTimer();
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }
}
