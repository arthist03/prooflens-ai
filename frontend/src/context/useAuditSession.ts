import { createContext, useContext, useMemo } from 'react';
import { useDocumentQueue } from '../hooks/useDocumentQueue';
import { useExtractedDocument } from '../hooks/useExtractedDocument';
import { useOcrPipeline } from '../hooks/useOcrPipeline';

export type AuditSessionContextValue = {
  queue: ReturnType<typeof useDocumentQueue>;
  ocr: ReturnType<typeof useOcrPipeline>;
  extraction: ReturnType<typeof useExtractedDocument>;
};

export const AuditSessionContext = createContext<AuditSessionContextValue | null>(null);

/**
 * Returns shared app-wide session state when inside AuditSessionProvider,
 * OR falls back cleanly to isolated hook instances for standalone component unit tests.
 */
export function useAuditSession(): AuditSessionContextValue {
  const ctx = useContext(AuditSessionContext);
  const fallbackQueue = useDocumentQueue();
  const fallbackOcr = useOcrPipeline();
  const fallbackLabels = useMemo(() => {
    const out: Record<string, string> = {};
    for (const d of fallbackQueue.documents) {
      out[d.id] = d.name;
    }
    return out;
  }, [fallbackQueue.documents]);
  const fallbackExtraction = useExtractedDocument(
    fallbackQueue.selectedDocument?.id ?? null,
    fallbackLabels,
  );

  return ctx ?? { queue: fallbackQueue, ocr: fallbackOcr, extraction: fallbackExtraction };
}
