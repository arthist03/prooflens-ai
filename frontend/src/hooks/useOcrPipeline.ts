import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThresholdMethod } from '../domain/imageProcessing';
import type {
  OcrComparisonSummary,
  OcrPageResult,
  OcrProgressEvent,
} from '../domain/ocrTypes';
import type { QueuedDocument } from '../domain/uploadQueue';
import { OcrCancelledError, OcrWorkerClient } from '../services/ocrWorkerClient';

export type OcrPipelineStatus = 'idle' | 'running' | 'completed' | 'cancelled' | 'error';

function revokePreviewUrls(pages: OcrPageResult[], comparison: OcrComparisonSummary | null): void {
  for (const p of pages) {
    if (p.processedPreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(p.processedPreviewUrl);
    }
  }
  if (comparison?.preprocessed.processedPreviewUrl?.startsWith('blob:')) {
    URL.revokeObjectURL(comparison.preprocessed.processedPreviewUrl);
  }
}

export function useOcrPipeline() {
  const clientRef = useRef<OcrWorkerClient | null>(null);
  const pagesRef = useRef<OcrPageResult[]>([]);
  const comparisonRef = useRef<OcrComparisonSummary | null>(null);
  const pdfPreviewUrlsRef = useRef<string[]>([]);

  const [status, setStatus] = useState<OcrPipelineStatus>('idle');
  const [progress, setProgress] = useState<OcrProgressEvent | null>(null);
  const [pages, setPages] = useState<OcrPageResult[]>([]);
  const [comparison, setComparison] = useState<OcrComparisonSummary | null>(null);
  const [pdfPagePreviews, setPdfPagePreviews] = useState<Array<{ pageNumber: number; url: string }>>([]);
  const [pdfTruncatedNotice, setPdfTruncatedNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const getClient = () => {
    if (!clientRef.current) {
      clientRef.current = new OcrWorkerClient();
    }
    return clientRef.current;
  };

  const cleanupStoredUrls = useCallback(() => {
    revokePreviewUrls(pagesRef.current, comparisonRef.current);
    for (const u of pdfPreviewUrlsRef.current) {
      if (u.startsWith('blob:')) URL.revokeObjectURL(u);
    }
    pdfPreviewUrlsRef.current = [];
  }, []);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    comparisonRef.current = comparison;
  }, [comparison]);

  useEffect(() => {
    return () => {
      cleanupStoredUrls();
      clientRef.current?.terminate();
    };
  }, [cleanupStoredUrls]);

  const clearOcr = useCallback(() => {
    cleanupStoredUrls();
    setStatus('idle');
    setProgress(null);
    setPages([]);
    setComparison(null);
    setPdfPagePreviews([]);
    setPdfTruncatedNotice(null);
    setErrorMessage(null);
  }, [cleanupStoredUrls]);

  const cancelOcr = useCallback(() => {
    clientRef.current?.cancelActiveJob();
    setStatus('cancelled');
    setProgress(null);
  }, []);

  const runOcrOnDocument = useCallback(
    async (doc: QueuedDocument, thresholdMethod: ThresholdMethod) => {
      cleanupStoredUrls();
      setStatus('running');
      setPages([]);
      setComparison(null);
      setPdfPagePreviews([]);
      setPdfTruncatedNotice(null);
      setErrorMessage(null);

      const client = getClient();
      const jobId = `ocr_${Date.now()}`;

      try {
        const { decodeImageUrlToRgba, rasterizePdfUrl } = await import(
          '../services/pdfRasterizer'
        );
        if (doc.kind === 'pdf') {
          setProgress({
            jobId,
            stage: 'rasterizing',
            progressPct: 10,
            pageNumber: 1,
            totalPages: 1,
          });
          const pdfRes = await rasterizePdfUrl(doc.previewUrl, (page, total) => {
            setProgress({
              jobId,
              stage: 'rasterizing',
              progressPct: Math.round((page / total) * 100),
              pageNumber: page,
              totalPages: total,
            });
          });

          const previewList = pdfRes.pages.map((p) => ({
            pageNumber: p.pageNumber,
            url: p.previewUrl,
          }));
          pdfPreviewUrlsRef.current = previewList.map((p) => p.url);
          setPdfPagePreviews(previewList);
          if (pdfRes.truncated) {
            setPdfTruncatedNotice(
              `Document has ${pdfRes.totalDocPages} pages; processed the first ${pdfRes.pages.length} pages.`,
            );
          }

          const results: OcrPageResult[] = [];
          for (const page of pdfRes.pages) {
            const pageResult = await client.runPage({
              jobId: `${jobId}_p${page.pageNumber}`,
              pageNumber: page.pageNumber,
              totalPages: pdfRes.pages.length,
              rgbaBuffer: page.rgbaBuffer,
              width: page.width,
              height: page.height,
              mode: 'preprocessed',
              thresholdMethod,
              returnProcessedImage: true,
              onProgress: setProgress,
            });
            results.push(pageResult);
          }
          setPages(results);
          setStatus('completed');
          setProgress(null);
          return;
        }

        const decoded = await decodeImageUrlToRgba(doc.previewUrl, doc.rotationDeg);
        const result = await client.runPage({
          jobId,
          pageNumber: 1,
          totalPages: 1,
          rgbaBuffer: decoded.rgbaBuffer,
          width: decoded.width,
          height: decoded.height,
          mode: 'preprocessed',
          thresholdMethod,
          returnProcessedImage: true,
          onProgress: setProgress,
        });
        setPages([result]);
        setStatus('completed');
        setProgress(null);
      } catch (err) {
        if (err instanceof OcrCancelledError) {
          setStatus('cancelled');
          setProgress(null);
          return;
        }
        setStatus('error');
        setProgress(null);
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to complete browser OCR for this document.',
        );
      }
    },
    [cleanupStoredUrls],
  );

  const compareOriginalVsPreprocessed = useCallback(
    async (doc: QueuedDocument, thresholdMethod: ThresholdMethod) => {
      cleanupStoredUrls();
      setStatus('running');
      setComparison(null);
      setErrorMessage(null);

      const client = getClient();
      try {
        const { decodeImageUrlToRgba, rasterizePdfUrl } = await import(
          '../services/pdfRasterizer'
        );
        let width: number;
        let height: number;
        let rawBuffer: ArrayBuffer;

        if (doc.kind === 'pdf') {
          const pdfRes = await rasterizePdfUrl(doc.previewUrl);
          const first = pdfRes.pages[0];
          if (!first) throw new Error('PDF contains no renderable pages.');
          pdfPreviewUrlsRef.current = pdfRes.pages.map((p) => p.previewUrl);
          setPdfPagePreviews([{ pageNumber: 1, url: first.previewUrl }]);
          width = first.width;
          height = first.height;
          rawBuffer = first.rgbaBuffer;
        } else {
          const decoded = await decodeImageUrlToRgba(doc.previewUrl, doc.rotationDeg);
          width = decoded.width;
          height = decoded.height;
          rawBuffer = decoded.rgbaBuffer;
        }

        // Duplicate buffer so first worker postMessage transfer does not detach the second run's input.
        const copyForPreprocessed = rawBuffer.slice(0);

        const origResult = await client.runPage({
          jobId: `cmp_orig_${Date.now()}`,
          pageNumber: 1,
          totalPages: 2,
          rgbaBuffer: rawBuffer,
          width,
          height,
          mode: 'original',
          thresholdMethod,
          returnProcessedImage: false,
          onProgress: setProgress,
        });

        const prepResult = await client.runPage({
          jobId: `cmp_prep_${Date.now()}`,
          pageNumber: 2,
          totalPages: 2,
          rgbaBuffer: copyForPreprocessed,
          width,
          height,
          mode: 'preprocessed',
          thresholdMethod,
          returnProcessedImage: true,
          onProgress: setProgress,
        });

        setPages([prepResult]);
        setComparison({ original: origResult, preprocessed: prepResult });
        setStatus('completed');
        setProgress(null);
      } catch (err) {
        if (err instanceof OcrCancelledError) {
          setStatus('cancelled');
          setProgress(null);
          return;
        }
        setStatus('error');
        setProgress(null);
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to run original vs preprocessed OCR comparison.',
        );
      }
    },
    [cleanupStoredUrls],
  );

  return {
    status,
    progress,
    pages,
    comparison,
    pdfPagePreviews,
    pdfTruncatedNotice,
    errorMessage,
    runOcrOnDocument,
    compareOriginalVsPreprocessed,
    cancelOcr,
    clearOcr,
  };
}
