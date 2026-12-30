/// <reference lib="webworker" />
import { createWorker, type Worker as TesseractWorker } from 'tesseract.js';
import {
  assessImageQuality,
  preprocessImageBuffer,
  rgbaToGrayscale,
  type ImageQualityMetrics,
  type ThresholdMethod,
} from '../domain/imageProcessing';
import {
  computeMeanWordConfidence,
  normalizeTesseractWords,
  type OcrWordBox,
  type RawTesseractBlockLike,
} from '../domain/ocrTypes';

export interface OcrWorkerRequest {
  jobId: string;
  pageNumber: number;
  totalPages: number;
  rgbaBuffer: ArrayBuffer;
  width: number;
  height: number;
  mode: 'preprocessed' | 'original';
  thresholdMethod: ThresholdMethod;
  returnProcessedImage?: boolean;
}

export type OcrWorkerResponse =
  | {
      type: 'progress';
      jobId: string;
      stage: 'preprocessing' | 'loading_ocr' | 'recognizing';
      progressPct: number;
      pageNumber: number;
      totalPages: number;
    }
  | {
      type: 'result';
      jobId: string;
      pageNumber: number;
      mode: 'preprocessed' | 'original';
      thresholdMethod: ThresholdMethod;
      text: string;
      meanConfidence: number;
      words: OcrWordBox[];
      quality: ImageQualityMetrics;
      preprocessMs: number;
      ocrMs: number;
      processedPngBuffer?: ArrayBuffer;
    }
  | {
      type: 'error';
      jobId: string;
      message: string;
    };

let sharedTesseractWorker: TesseractWorker | null = null;
let progressSink: ((stage: 'loading_ocr' | 'recognizing', pct: number) => void) | null = null;

async function getTesseractWorker(): Promise<TesseractWorker> {
  if (sharedTesseractWorker) {
    return sharedTesseractWorker;
  }
  sharedTesseractWorker = await createWorker('eng', 1, {
    logger: (msg) => {
      const pct = Math.round((msg.progress ?? 0) * 100);
      if (msg.status.includes('recognizing')) {
        progressSink?.('recognizing', pct);
      } else {
        progressSink?.('loading_ocr', pct);
      }
    },
  });
  return sharedTesseractWorker;
}

async function encodeRgbaToPngBlob(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Blob> {
  if (typeof OffscreenCanvas === 'undefined') {
    throw new Error('OffscreenCanvas is required inside the OCR Web Worker.');
  }
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('OffscreenCanvas 2D context unavailable.');
  }
  const copy = new Uint8ClampedArray(new ArrayBuffer(rgba.byteLength));
  copy.set(rgba);
  const imgData = new ImageData(copy, width, height);
  ctx.putImageData(imgData, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

self.onmessage = async (event: MessageEvent<OcrWorkerRequest>) => {
  const req = event.data;
  const currentJobId = req.jobId;
  const currentPage = req.pageNumber;
  const currentTotal = req.totalPages;

  const postProgress = (stage: 'preprocessing' | 'loading_ocr' | 'recognizing', pct: number) => {
    const msg: OcrWorkerResponse = {
      type: 'progress',
      jobId: currentJobId,
      stage,
      progressPct: Math.max(0, Math.min(100, pct)),
      pageNumber: currentPage,
      totalPages: currentTotal,
    };
    self.postMessage(msg);
  };

  progressSink = postProgress;

  try {
    const rawRgba = new Uint8ClampedArray(req.rgbaBuffer);

    let targetRgba: Uint8ClampedArray = rawRgba;
    let targetW = req.width;
    let targetH = req.height;
    let preprocessMs = 0;
    let quality: ImageQualityMetrics;

    if (req.mode === 'preprocessed') {
      postProgress('preprocessing', 25);
      const prep = preprocessImageBuffer(rawRgba, req.width, req.height, {
        thresholdMethod: req.thresholdMethod,
      });
      targetRgba = new Uint8ClampedArray(prep.rgba);
      targetW = prep.width;
      targetH = prep.height;
      preprocessMs = prep.durationMs;
      quality = prep.quality;
    } else {
      const gray = rgbaToGrayscale(rawRgba, req.width, req.height);
      quality = assessImageQuality(gray, req.width, req.height);
    }

    const pngBlob = await encodeRgbaToPngBlob(targetRgba, targetW, targetH);

    const worker = await getTesseractWorker();

    const ocrStarted = performance.now();
    const res = await worker.recognize(pngBlob, undefined, {
      text: true,
      blocks: true,
    });
    const ocrMs = Number((performance.now() - ocrStarted).toFixed(2));

    const blocks = (res.data.blocks ?? null) as RawTesseractBlockLike[] | null;
    const words = normalizeTesseractWords(blocks, targetW, targetH);
    const meanConfidence = computeMeanWordConfidence(words, res.data.confidence);

    let processedPngBuffer: ArrayBuffer | undefined;
    if (req.returnProcessedImage && req.mode === 'preprocessed') {
      processedPngBuffer = await pngBlob.arrayBuffer();
    }

    const payload: OcrWorkerResponse = {
      type: 'result',
      jobId: req.jobId,
      pageNumber: req.pageNumber,
      mode: req.mode,
      thresholdMethod: req.thresholdMethod,
      text: res.data.text.trim(),
      meanConfidence,
      words,
      quality,
      preprocessMs,
      ocrMs,
      ...(processedPngBuffer ? { processedPngBuffer } : {}),
    };

    if (processedPngBuffer) {
      self.postMessage(payload, [processedPngBuffer]);
    } else {
      self.postMessage(payload);
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'OCR worker encountered an error. Check offline language cache or try another image.';
    const errorMsg: OcrWorkerResponse = {
      type: 'error',
      jobId: req.jobId,
      message,
    };
    self.postMessage(errorMsg);
  }
};
