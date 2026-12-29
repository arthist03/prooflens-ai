import { useCallback, useEffect, useRef, useState } from 'react';
import type { CropRect } from '../domain/fileValidation';
import {
  applyDocumentCropResult,
  clearQueue,
  createEmptyQueueState,
  enqueueDocument,
  removeDocument,
  resetDocumentEdits,
  rotateDocument,
  selectDocument,
  type QueuedDocument,
  type UploadQueueState,
} from '../domain/uploadQueue';
import {
  createSyntheticSampleFiles,
  ingestBrowserFile,
  renderTransformedImageUrl,
} from '../services/fileIngestion';

function revokeUrls(urls: string[]): void {
  for (const url of urls) {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}

export function useDocumentQueue() {
  const [queue, setQueue] = useState<UploadQueueState>(createEmptyQueueState);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const activeUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const nextUrls = new Set<string>();
    for (const id of queue.order) {
      const doc = queue.byId[id];
      if (doc) {
        if (doc.originalUrl) nextUrls.add(doc.originalUrl);
        if (doc.previewUrl) nextUrls.add(doc.previewUrl);
      }
    }
    activeUrlsRef.current = nextUrls;
  }, [queue]);

  useEffect(() => {
    return () => {
      revokeUrls(Array.from(activeUrlsRef.current));
    };
  }, []);

  const addFiles = useCallback(async (files: FileList | File[], isSample = false) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setIsLoadingFiles(true);
    setErrors([]);
    setNotice(null);

    const newErrors: string[] = [];
    const newNotices: string[] = [];
    const ingestedDocs: Array<Omit<QueuedDocument, 'rotationDeg' | 'cropRect' | 'status'>> = [];

    for (const file of fileArray) {
      const result = await ingestBrowserFile(file, { isSample });
      if (result.ok) {
        ingestedDocs.push(result.doc);
      } else {
        newErrors.push(result.message);
      }
    }

    const toRevoke: string[] = [];
    setQueue((prev) => {
      let current = prev;
      for (const doc of ingestedDocs) {
        const res = enqueueDocument(current, doc);
        current = res.state;
        toRevoke.push(...res.revokedUrls);
        if (res.notice) {
          newNotices.push(res.notice.message);
        }
      }
      return current;
    });

    revokeUrls(toRevoke);

    if (newErrors.length > 0) {
      setErrors(newErrors);
    }
    if (newNotices.length > 0) {
      setNotice(newNotices[0] ?? null);
    } else if (ingestedDocs.length > 0 && newErrors.length > 0) {
      setNotice(`Loaded ${ingestedDocs.length} valid file(s); ${newErrors.length} skipped.`);
    }

    setIsLoadingFiles(false);
  }, []);

  const loadSampleDocuments = useCallback(async () => {
    setIsLoadingFiles(true);
    try {
      const sampleFiles = await createSyntheticSampleFiles();
      if (sampleFiles.length === 0) {
        setErrors(['Unable to generate synthetic sample previews in this browser context.']);
        setIsLoadingFiles(false);
        return;
      }
      await addFiles(sampleFiles, true);
    } catch {
      setErrors(['Failed to prepare synthetic sample documents.']);
      setIsLoadingFiles(false);
    }
  }, [addFiles]);

  const removeById = useCallback((id: string) => {
    setQueue((prev) => {
      const res = removeDocument(prev, id);
      revokeUrls(res.revokedUrls);
      return res.state;
    });
  }, []);

  const clearAll = useCallback(() => {
    setErrors([]);
    setNotice(null);
    setQueue((prev) => {
      const res = clearQueue(prev);
      revokeUrls(res.revokedUrls);
      return res.state;
    });
  }, []);

  const selectById = useCallback((id: string) => {
    setQueue((prev) => selectDocument(prev, id));
  }, []);

  const rotateById = useCallback((id: string, deltaDeg: 90 | -90) => {
    setQueue((prev) => rotateDocument(prev, id, deltaDeg));
  }, []);

  const applyCrop = useCallback(
    async (id: string, cropRect: CropRect) => {
      const target = queue.byId[id];
      if (!target || target.kind !== 'image') return;
      setIsLoadingFiles(true);
      setErrors([]);
      try {
        const rendered = await renderTransformedImageUrl(
          target.previewUrl,
          target.rotationDeg,
          cropRect,
        );
        setQueue((prev) => {
          const res = applyDocumentCropResult(
            prev,
            id,
            cropRect,
            rendered.url,
            rendered.width,
            rendered.height,
          );
          revokeUrls(res.revokedUrls);
          return res.state;
        });
        setNotice(`Cropped ${target.name} (${rendered.width} x ${rendered.height} px).`);
      } catch {
        setErrors([`Could not crop ${target.name}. Try resetting edits first.`]);
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [queue.byId],
  );

  const resetEdits = useCallback((id: string) => {
    setQueue((prev) => {
      const res = resetDocumentEdits(prev, id);
      revokeUrls(res.revokedUrls);
      return res.state;
    });
    setNotice('Restored original document preview.');
  }, []);

  const dismissErrors = useCallback(() => {
    setErrors([]);
    setNotice(null);
  }, []);

  const documents: QueuedDocument[] = queue.order
    .map((id) => queue.byId[id])
    .filter((doc): doc is QueuedDocument => Boolean(doc));

  const selectedDocument: QueuedDocument | null = queue.selectedId
    ? (queue.byId[queue.selectedId] ?? null)
    : null;

  return {
    documents,
    selectedDocument,
    isLoadingFiles,
    errors,
    notice,
    addFiles,
    loadSampleDocuments,
    removeById,
    clearAll,
    selectById,
    rotateById,
    applyCrop,
    resetEdits,
    dismissErrors,
  };
}
