let pdfjsLibPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([lib, workerMod]) => {
      lib.GlobalWorkerOptions.workerSrc = workerMod.default;
      return lib;
    });
  }
  return pdfjsLibPromise;
}

export const MAX_PDF_PAGES = 10;
export const MAX_RASTER_DIMENSION_PX = 2000;

export interface RasterizedPage {
  pageNumber: number;
  width: number;
  height: number;
  rgbaBuffer: ArrayBuffer;
  previewUrl: string;
}

/**
 * Decode an image URL (applying rotationDeg) into an upright RGBA ArrayBuffer.
 */
export async function decodeImageUrlToRgba(
  url: string,
  rotationDeg: 0 | 90 | 180 | 270,
): Promise<{ width: number; height: number; rgbaBuffer: ArrayBuffer }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image pixels for OCR.'));
    el.src = url;
  });

  const swap = rotationDeg === 90 || rotationDeg === 270;
  let outW = swap ? img.naturalHeight : img.naturalWidth;
  let outH = swap ? img.naturalWidth : img.naturalHeight;

  const longest = Math.max(outW, outH);
  if (longest > MAX_RASTER_DIMENSION_PX) {
    const scale = MAX_RASTER_DIMENSION_PX / longest;
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const drawW = swap ? outH : outW;
  const drawH = swap ? outW : outH;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

  const imageData = ctx.getImageData(0, 0, outW, outH);
  const copy = new Uint8ClampedArray(imageData.data);
  return {
    width: outW,
    height: outH,
    rgbaBuffer: copy.buffer,
  };
}

/**
 * Render up to MAX_PDF_PAGES pages from a local PDF object URL using PDF.js.
 */
export async function rasterizePdfUrl(
  pdfUrl: string,
  onPageProgress?: (page: number, total: number) => void,
): Promise<{ pages: RasterizedPage[]; totalDocPages: number; truncated: boolean }> {
  const [pdfjsLib, response] = await Promise.all([getPdfJs(), fetch(pdfUrl)]);
  const data = new Uint8Array(await response.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdfDoc = await loadingTask.promise;

  try {
    const totalDocPages = pdfDoc.numPages;
    const renderCount = Math.min(totalDocPages, MAX_PDF_PAGES);
    const pages: RasterizedPage[] = [];

    for (let pageNo = 1; pageNo <= renderCount; pageNo++) {
      onPageProgress?.(pageNo, renderCount);
      const page = await pdfDoc.getPage(pageNo);
      const baseViewport = page.getViewport({ scale: 1.0 });
      const longest = Math.max(baseViewport.width, baseViewport.height);
      const scale = Math.min(2.2, MAX_RASTER_DIMENSION_PX / Math.max(1, longest));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error(`Unable to render PDF page ${pageNo}.`);
      }

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const rgbaCopy = new Uint8ClampedArray(imageData.data);

      const previewBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error(`Unable to create preview for PDF page ${pageNo}.`));
        }, 'image/png');
      });

      pages.push({
        pageNumber: pageNo,
        width: canvas.width,
        height: canvas.height,
        rgbaBuffer: rgbaCopy.buffer,
        previewUrl: URL.createObjectURL(previewBlob),
      });
    }

    return {
      pages,
      totalDocPages,
      truncated: totalDocPages > MAX_PDF_PAGES,
    };
  } finally {
    await pdfDoc.cleanup();
    await loadingTask.destroy();
  }
}
