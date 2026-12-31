import {
  DEFAULT_UPLOAD_LIMITS,
  clampCropRect,
  validateFileHeaderAndLimits,
  type CropRect,
  type UploadLimits,
} from '../domain/fileValidation';
import type { QueuedDocument } from '../domain/uploadQueue';

export type IngestedFileResult =
  | { ok: true; doc: Omit<QueuedDocument, 'rotationDeg' | 'cropRect' | 'status'> }
  | { ok: false; fileName: string; message: string };

async function computeContentSignature(file: File): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const buffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below if subtle crypto is unavailable in a test environment.
    }
  }
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function readImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = (dims: { width: number; height: number } | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(dims);
    };
    const timer = setTimeout(() => finish(null), 400);
    const img = new Image();
    img.onload = () => finish({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => finish(null);
    img.src = url;
  });
}

export async function ingestBrowserFile(
  file: File,
  options: { isSample?: boolean; limits?: UploadLimits } = {},
): Promise<IngestedFileResult> {
  const headerSlice = file.slice(0, 16);
  const headerBuffer = await headerSlice.arrayBuffer();
  const headerBytes = new Uint8Array(headerBuffer);

  const validation = validateFileHeaderAndLimits(
    { name: file.name, size: file.size, declaredType: file.type },
    headerBytes,
    options.limits ?? DEFAULT_UPLOAD_LIMITS,
  );

  if (!validation.ok) {
    return {
      ok: false,
      fileName: file.name,
      message: validation.message,
    };
  }

  const contentSignature = await computeContentSignature(file);
  const objectUrl = URL.createObjectURL(file);
  const dims = validation.kind === 'image' ? await readImageDimensions(objectUrl) : null;
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `doc_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  return {
    ok: true,
    doc: {
      id,
      name: file.name,
      sizeBytes: file.size,
      mime: validation.mime,
      kind: validation.kind,
      contentSignature,
      originalUrl: objectUrl,
      previewUrl: objectUrl,
      widthPx: dims ? dims.width : null,
      heightPx: dims ? dims.height : null,
      isSample: Boolean(options.isSample),
    },
  };
}

/**
 * Render rotation and percentage crop to a new PNG blob URL offscreen.
 */
export async function renderTransformedImageUrl(
  sourceUrl: string,
  rotationDeg: 0 | 90 | 180 | 270,
  cropRect: CropRect,
): Promise<{ url: string; width: number; height: number }> {
  const clamped = clampCropRect(cropRect);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to decode image for crop transformation.'));
    image.src = sourceUrl;
  });

  const sx = Math.floor((clamped.xPct / 100) * img.naturalWidth);
  const sy = Math.floor((clamped.yPct / 100) * img.naturalHeight);
  const sw = Math.max(1, Math.floor((clamped.widthPct / 100) * img.naturalWidth));
  const sh = Math.max(1, Math.floor((clamped.heightPct / 100) * img.naturalHeight));

  const rotatedSwap = rotationDeg === 90 || rotationDeg === 270;
  const outW = rotatedSwap ? sh : sw;
  const outH = rotatedSwap ? sw : sh;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas 2D context is unavailable for crop output.');
  }
  outCtx.translate(outW / 2, outH / 2);
  outCtx.rotate((rotationDeg * Math.PI) / 180);
  outCtx.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Failed to encode cropped image.'));
    }, 'image/png');
  });

  return {
    url: URL.createObjectURL(blob),
    width: outW,
    height: outH,
  };
}

interface SyntheticReceiptSpec {
  fileName: string;
  merchant: string;
  date: string;
  invoice: string;
  lines: Array<{ label: string; amount: string }>;
  subtotal: string;
  tax: string;
  total: string;
}

const SYNTHETIC_SAMPLE_SPECS: SyntheticReceiptSpec[] = [
  {
    fileName: 'sample_metromart_401.png',
    merchant: 'MetroMart Fresh #401 (Synthetic)',
    date: '2026-11-04',
    invoice: 'INV MM-4019',
    lines: [
      { label: '2x Arabica Beans 500g', amount: '$24.00' },
      { label: '1x Oat Milk Barista', amount: '$15.63' },
    ],
    subtotal: '$39.63',
    tax: '$3.17',
    total: '$42.80',
  },
  {
    fileName: 'sample_northstar_882.png',
    merchant: 'Northstar Hardware #882 (Synthetic)',
    date: '2026-11-09',
    invoice: 'INV NH-8821',
    lines: [
      { label: '1x Precision Caliper', amount: '$78.50' },
      { label: '2x Hex Driver Set', amount: '$40.00' },
    ],
    subtotal: '$118.50',
    tax: '$9.48',
    total: '$129.38',
  },
];

export async function createSyntheticSampleFiles(): Promise<File[]> {
  const files: File[] = [];
  for (const spec of SYNTHETIC_SAMPLE_SPECS) {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 560, 760);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(spec.merchant, 44, 78);

    ctx.fillStyle = '#475569';
    ctx.font = '18px monospace';
    ctx.fillText(`Date: ${spec.date}`, 44, 122);
    ctx.fillText(spec.invoice, 360, 122);

    ctx.beginPath();
    ctx.moveTo(44, 154);
    ctx.lineTo(556, 154);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '20px sans-serif';
    let y = 210;
    for (const line of spec.lines) {
      ctx.fillText(line.label, 44, y);
      ctx.fillText(line.amount, 440, y);
      y += 48;
    }

    ctx.beginPath();
    ctx.moveTo(44, 420);
    ctx.lineTo(556, 420);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillText('Subtotal', 44, 480);
    ctx.fillText('Tax', 44, 530);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(spec.subtotal, 440, 480);
    ctx.fillText(spec.tax, 440, 530);

    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Total', 44, 600);
    ctx.fillText(spec.total, 430, 600);

    ctx.fillStyle = '#64748B';
    ctx.font = '15px sans-serif';
    ctx.fillText('SYNTHETIC SAMPLE RECEIPT - GENERATED LOCALLY', 44, 736);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob) {
      files.push(new File([blob], spec.fileName, { type: 'image/png' }));
    }
  }
  return files;
}
