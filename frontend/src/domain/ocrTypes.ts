import type { ImageQualityMetrics, ThresholdMethod } from './imageProcessing';

export interface NormalizedBbox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OcrWordBox {
  text: string;
  confidence: number;
  bbox: NormalizedBbox;
}

export interface OcrPageResult {
  pageNumber: number;
  mode: 'preprocessed' | 'original';
  thresholdMethod: ThresholdMethod;
  text: string;
  meanConfidence: number;
  words: OcrWordBox[];
  quality: ImageQualityMetrics;
  preprocessMs: number;
  ocrMs: number;
  processedPreviewUrl?: string;
}

export interface OcrComparisonSummary {
  original: OcrPageResult;
  preprocessed: OcrPageResult;
}

export interface OcrProgressEvent {
  jobId: string;
  stage: 'rasterizing' | 'preprocessing' | 'loading_ocr' | 'recognizing';
  progressPct: number;
  pageNumber: number;
  totalPages: number;
}

interface RawTesseractBbox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface RawTesseractBlockLike {
  paragraphs: Array<{
    lines: Array<{
      words: Array<{
        text: string;
        confidence: number;
        bbox: RawTesseractBbox;
      }>;
    }>;
  }>;
}

/**
 * Flatten Tesseract v7 Block->Paragraph->Line->Word tree into normalized [0..1] word boxes.
 */
export function normalizeTesseractWords(
  blocks: RawTesseractBlockLike[] | null | undefined,
  imageWidth: number,
  imageHeight: number,
): OcrWordBox[] {
  if (!blocks || imageWidth <= 0 || imageHeight <= 0) {
    return [];
  }
  const words: OcrWordBox[] = [];
  for (const block of blocks) {
    for (const para of block.paragraphs) {
      for (const line of para.lines) {
        for (const w of line.words) {
          const trimmed = w.text.trim();
          if (!trimmed) continue;
          const x = Math.max(0, Math.min(1, w.bbox.x0 / imageWidth));
          const y = Math.max(0, Math.min(1, w.bbox.y0 / imageHeight));
          const x2 = Math.max(x, Math.min(1, w.bbox.x1 / imageWidth));
          const y2 = Math.max(y, Math.min(1, w.bbox.y1 / imageHeight));
          words.push({
            text: trimmed,
            confidence: Number((w.confidence / 100).toFixed(3)),
            bbox: {
              x: Number(x.toFixed(4)),
              y: Number(y.toFixed(4)),
              w: Number((x2 - x).toFixed(4)),
              h: Number((y2 - y).toFixed(4)),
            },
          });
        }
      }
    }
  }
  return words;
}

export function computeMeanWordConfidence(words: OcrWordBox[], fallbackPct: number): number {
  if (words.length === 0) {
    return Number((Math.max(0, Math.min(100, fallbackPct)) / 100).toFixed(3));
  }
  const sum = words.reduce((acc, w) => acc + w.confidence, 0);
  return Number((sum / words.length).toFixed(3));
}
