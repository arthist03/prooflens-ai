export type ThresholdMethod = 'adaptive' | 'otsu';
export type QualityRating = 'good' | 'fair' | 'poor';

export interface ImageQualityMetrics {
  width: number;
  height: number;
  meanBrightness: number;
  contrastStdDev: number;
  laplacianVariance: number;
  rating: QualityRating;
  warnings: string[];
}

export interface PreprocessOptions {
  maxDimension?: number;
  minHeightForOcr?: number;
  thresholdMethod?: ThresholdMethod;
  applyDenoise?: boolean;
  applyContrastStretch?: boolean;
}

export interface PreprocessResult {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  otsuThreshold: number;
  quality: ImageQualityMetrics;
  durationMs: number;
}

export const MAX_OCR_DIMENSION_PX = 1800;
export const MAX_OCR_TOTAL_PIXELS = 4_000_000;

/**
 * Convert an RGBA pixel buffer (length = width * height * 4) to 8-bit luminance.
 */
export function rgbaToGrayscale(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const count = width * height;
  const gray = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * Convert a single-channel grayscale/binary buffer back into an opaque RGBA buffer.
 */
export function grayscaleToRgba(gray: Uint8Array): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0; i < gray.length; i++) {
    const v = gray[i] ?? 0;
    const offset = i * 4;
    rgba[offset] = v;
    rgba[offset + 1] = v;
    rgba[offset + 2] = v;
    rgba[offset + 3] = 255;
  }
  return rgba;
}

/**
 * Bilinear resize on a single-channel grayscale matrix.
 */
export function resizeGrayscaleBilinear(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Uint8Array {
  if (srcW === dstW && srcH === dstH) {
    return new Uint8Array(src);
  }
  const dst = new Uint8Array(dstW * dstH);
  const xRatio = srcW > 1 ? (srcW - 1) / Math.max(1, dstW - 1) : 0;
  const yRatio = srcH > 1 ? (srcH - 1) / Math.max(1, dstH - 1) : 0;

  for (let y = 0; y < dstH; y++) {
    const gy = y * yRatio;
    const y0 = Math.floor(gy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const dy = gy - y0;

    for (let x = 0; x < dstW; x++) {
      const gx = x * xRatio;
      const x0 = Math.floor(gx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const dx = gx - x0;

      const p00 = src[y0 * srcW + x0] ?? 0;
      const p10 = src[y0 * srcW + x1] ?? 0;
      const p01 = src[y1 * srcW + x0] ?? 0;
      const p11 = src[y1 * srcW + x1] ?? 0;

      const top = p00 * (1 - dx) + p10 * dx;
      const bottom = p01 * (1 - dx) + p11 * dx;
      dst[y * dstW + x] = Math.round(top * (1 - dy) + bottom * dy);
    }
  }
  return dst;
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_OCR_DIMENSION_PX,
  minHeightForOcr = 600,
): { width: number; height: number } {
  let w = Math.max(1, Math.round(width));
  let h = Math.max(1, Math.round(height));

  if (h < minHeightForOcr && Math.max(w, h) < maxDimension) {
    const upscale = Math.min(2, minHeightForOcr / h);
    w = Math.round(w * upscale);
    h = Math.round(h * upscale);
  }

  const longest = Math.max(w, h);
  if (longest > maxDimension) {
    const scale = maxDimension / longest;
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }

  if (w * h > MAX_OCR_TOTAL_PIXELS) {
    const areaScale = Math.sqrt(MAX_OCR_TOTAL_PIXELS / (w * h));
    w = Math.max(1, Math.floor(w * areaScale));
    h = Math.max(1, Math.floor(h * areaScale));
  }

  return { width: w, height: h };
}

/**
 * Assess brightness, contrast, and discrete 3x3 Laplacian variance sharpness.
 */
export function assessImageQuality(
  gray: Uint8Array,
  width: number,
  height: number,
): ImageQualityMetrics {
  const n = width * height;
  if (n === 0) {
    return {
      width,
      height,
      meanBrightness: 0,
      contrastStdDev: 0,
      laplacianVariance: 0,
      rating: 'poor',
      warnings: ['Image contains zero pixels.'],
    };
  }

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += gray[i] ?? 0;
  }
  const mean = sum / n;

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = (gray[i] ?? 0) - mean;
    varSum += diff * diff;
  }
  const contrastStdDev = Math.sqrt(varSum / n);

  // 3x3 discrete Laplacian kernel: [0,1,0; 1,-4,1; 0,1,0] on interior pixels
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;

  if (width >= 3 && height >= 3) {
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const val =
          (gray[idx - width] ?? 0) +
          (gray[idx - 1] ?? 0) +
          (gray[idx + 1] ?? 0) +
          (gray[idx + width] ?? 0) -
          4 * (gray[idx] ?? 0);
        lapSum += val;
        lapSqSum += val * val;
        lapCount++;
      }
    }
  }

  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const laplacianVariance =
    lapCount > 0 ? Math.max(0, lapSqSum / lapCount - lapMean * lapMean) : 0;

  const warnings: string[] = [];
  if (mean < 65) warnings.push('Low lighting detected. Brighter illumination may improve OCR.');
  if (mean > 242) warnings.push('Overexposed image. Avoid glare on thermal paper.');
  if (contrastStdDev < 22) warnings.push('Low contrast or faded receipt print.');
  if (laplacianVariance < 45 && width >= 16 && height >= 16) {
    warnings.push('Image looks blurry. Hold camera steady or crop tighter.');
  }
  if (Math.min(width, height) < 250) {
    warnings.push('Low resolution image. Higher resolution improves small digit accuracy.');
  }

  let rating: QualityRating = 'good';
  if (warnings.length >= 2 || contrastStdDev < 12 || (laplacianVariance < 18 && width >= 16)) {
    rating = 'poor';
  } else if (warnings.length === 1) {
    rating = 'fair';
  }

  return {
    width,
    height,
    meanBrightness: Number(mean.toFixed(1)),
    contrastStdDev: Number(contrastStdDev.toFixed(1)),
    laplacianVariance: Number(laplacianVariance.toFixed(1)),
    rating,
    warnings,
  };
}

/**
 * 3x3 median filter for salt-and-pepper noise reduction while preserving text edges.
 */
export function medianFilter3x3(gray: Uint8Array, width: number, height: number): Uint8Array {
  if (width < 3 || height < 3) {
    return new Uint8Array(gray);
  }
  const out = new Uint8Array(gray);
  const windowVals = new Uint8Array(9);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const r = (y + dy) * width;
        for (let dx = -1; dx <= 1; dx++) {
          windowVals[k++] = gray[r + x + dx] ?? 0;
        }
      }
      // Insertion sort 9 items in-place -> median is index 4
      for (let i = 1; i < 9; i++) {
        const key = windowVals[i] ?? 0;
        let j = i - 1;
        while (j >= 0 && (windowVals[j] ?? 0) > key) {
          windowVals[j + 1] = windowVals[j] ?? 0;
          j--;
        }
        windowVals[j + 1] = key;
      }
      out[row + x] = windowVals[4] ?? 0;
    }
  }
  return out;
}

/**
 * Percentile contrast stretch (2nd..98th percentile -> 0..255) for faded thermal paper.
 */
export function percentileContrastStretch(gray: Uint8Array): Uint8Array {
  const n = gray.length;
  if (n === 0) return new Uint8Array(0);

  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const v = gray[i] ?? 0;
    hist[v] = (hist[v] ?? 0) + 1;
  }

  const lowTarget = Math.floor(n * 0.02);
  const highTarget = Math.floor(n * 0.98);
  let cumulative = 0;
  let low = 0;
  let high = 255;

  for (let v = 0; v < 256; v++) {
    cumulative += hist[v] ?? 0;
    if (cumulative >= lowTarget) {
      low = v;
      break;
    }
  }
  cumulative = 0;
  for (let v = 0; v < 256; v++) {
    cumulative += hist[v] ?? 0;
    if (cumulative >= highTarget) {
      high = v;
      break;
    }
  }

  if (high <= low + 4) {
    return new Uint8Array(gray);
  }

  const scale = 255 / (high - low);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const val = gray[i] ?? 0;
    out[i] = Math.max(0, Math.min(255, Math.round((val - low) * scale)));
  }
  return out;
}

/**
 * Otsu's global threshold minimizing intra-class variance in O(W*H + 256).
 */
export function computeOtsuThreshold(gray: Uint8Array): number {
  const n = gray.length;
  if (n === 0) return 128;

  const hist = new Uint32Array(256);
  let totalSum = 0;
  for (let i = 0; i < n; i++) {
    const v = gray[i] ?? 0;
    hist[v] = (hist[v] ?? 0) + 1;
    totalSum += v;
  }

  let sumB = 0;
  let wB = 0;
  let maxBetweenVar = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    const count = hist[t] ?? 0;
    wB += count;
    if (wB === 0) continue;
    const wF = n - wB;
    if (wF === 0) break;

    sumB += t * count;
    const mB = sumB / wB;
    const mF = (totalSum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxBetweenVar) {
      maxBetweenVar = betweenVar;
      threshold = t;
    }
  }
  return threshold;
}

export function applyGlobalThreshold(gray: Uint8Array, threshold: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = (gray[i] ?? 0) > threshold ? 255 : 0;
  }
  return out;
}

/**
 * Local adaptive mean thresholding using a 2D Integral Image (Summed-Area Table)
 * so any window radius runs in O(W*H) time instead of O(W*H*r^2).
 */
export function applyAdaptiveThreshold(
  gray: Uint8Array,
  width: number,
  height: number,
  radius = 15,
  biasOffset = 10,
): Uint8Array {
  const stride = width + 1;
  const integral = new Int32Array((width + 1) * (height + 1));

  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    const srcRow = (y - 1) * width;
    const dstRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= width; x++) {
      rowSum += gray[srcRow + (x - 1)] ?? 0;
      integral[dstRow + x] = (integral[prevRow + x] ?? 0) + rowSum;
    }
  }

  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);

      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        (integral[(y1 + 1) * stride + (x1 + 1)] ?? 0) -
        (integral[y0 * stride + (x1 + 1)] ?? 0) -
        (integral[(y1 + 1) * stride + x0] ?? 0) +
        (integral[y0 * stride + x0] ?? 0);

      const localMean = sum / area;
      const val = gray[y * width + x] ?? 0;
      out[y * width + x] = val < localMean - biasOffset ? 0 : 255;
    }
  }
  return out;
}

/**
 * Full deterministic CV pipeline for receipt/invoice OCR preparation.
 */
export function preprocessImageBuffer(
  rgba: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  options: PreprocessOptions = {},
): PreprocessResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const rawGray = rgbaToGrayscale(rgba, srcWidth, srcHeight);
  const quality = assessImageQuality(rawGray, srcWidth, srcHeight);

  const target = computeTargetDimensions(
    srcWidth,
    srcHeight,
    options.maxDimension ?? MAX_OCR_DIMENSION_PX,
    options.minHeightForOcr ?? 600,
  );
  let work = resizeGrayscaleBilinear(rawGray, srcWidth, srcHeight, target.width, target.height);

  if (options.applyDenoise !== false) {
    work = medianFilter3x3(work, target.width, target.height);
  }
  if (options.applyContrastStretch !== false) {
    work = percentileContrastStretch(work);
  }

  const otsuThreshold = computeOtsuThreshold(work);
  const method = options.thresholdMethod ?? 'adaptive';
  const binary =
    method === 'otsu'
      ? applyGlobalThreshold(work, otsuThreshold)
      : applyAdaptiveThreshold(work, target.width, target.height);

  const outRgba = grayscaleToRgba(binary);
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    rgba: outRgba,
    width: target.width,
    height: target.height,
    otsuThreshold,
    quality,
    durationMs: Number((ended - started).toFixed(2)),
  };
}
