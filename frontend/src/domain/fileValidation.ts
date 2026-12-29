export type SupportedMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf';
export type DocumentKind = 'image' | 'pdf';

export interface UploadLimits {
  maxFileSizeBytes: number;
  maxBatchFiles: number;
}

export const DEFAULT_UPLOAD_LIMITS: UploadLimits = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
  maxBatchFiles: 20,
};

export interface CropRect {
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export const FULL_CROP_RECT: CropRect = {
  xPct: 0,
  yPct: 0,
  widthPct: 100,
  heightPct: 100,
};

export type FileValidationResult =
  | { ok: true; mime: SupportedMime; kind: DocumentKind }
  | { ok: false; code: 'EMPTY_FILE' | 'FILE_TOO_LARGE' | 'UNSUPPORTED_FILE'; message: string };

/**
 * Inspect leading file magic bytes rather than trusting file extensions or browser MIME labels.
 */
export function detectFileSignature(bytes: Uint8Array): SupportedMime | null {
  if (bytes.length >= 8) {
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (isPng) return 'image/png';
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp';
  }

  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  ) {
    return 'application/pdf';
  }

  return null;
}

export function validateFileHeaderAndLimits(
  meta: { name: string; size: number; declaredType: string },
  headerBytes: Uint8Array,
  limits: UploadLimits = DEFAULT_UPLOAD_LIMITS,
): FileValidationResult {
  if (meta.size <= 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      message: `${meta.name} is empty (0 bytes). Select a valid receipt image or PDF.`,
    };
  }

  if (meta.size > limits.maxFileSizeBytes) {
    const limitMb = Math.round(limits.maxFileSizeBytes / (1024 * 1024));
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `${meta.name} exceeds the ${limitMb} MB file size limit.`,
    };
  }

  const detectedMime = detectFileSignature(headerBytes);
  if (!detectedMime) {
    return {
      ok: false,
      code: 'UNSUPPORTED_FILE',
      message: `${meta.name} is not a supported PNG, JPEG, WebP, or PDF file (signature mismatch).`,
    };
  }

  const declared = meta.declaredType.toLowerCase();
  if (declared && declared !== detectedMime && !(declared === 'image/jpg' && detectedMime === 'image/jpeg')) {
    return {
      ok: false,
      code: 'UNSUPPORTED_FILE',
      message: `${meta.name} file header (${detectedMime}) does not match declared type (${meta.declaredType}).`,
    };
  }

  return {
    ok: true,
    mime: detectedMime,
    kind: detectedMime === 'application/pdf' ? 'pdf' : 'image',
  };
}

export function normalizeRotationDeg(degrees: number): 0 | 90 | 180 | 270 {
  const normalized = ((Math.round(degrees / 90) * 90) % 360 + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

/**
 * Clamp percentage crop values so width/height stay >= 10% and never exceed [0..100].
 */
export function clampCropRect(rect: CropRect): CropRect {
  const minSpan = 10;
  const xPct = Math.max(0, Math.min(100 - minSpan, Math.round(rect.xPct)));
  const yPct = Math.max(0, Math.min(100 - minSpan, Math.round(rect.yPct)));
  const widthPct = Math.max(minSpan, Math.min(100 - xPct, Math.round(rect.widthPct)));
  const heightPct = Math.max(minSpan, Math.min(100 - yPct, Math.round(rect.heightPct)));
  return { xPct, yPct, widthPct, heightPct };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
