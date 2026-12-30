import { useMemo, type ReactNode } from 'react';
import { useDocumentQueue } from '../hooks/useDocumentQueue';
import { useExtractedDocument } from '../hooks/useExtractedDocument';
import { useOcrPipeline } from '../hooks/useOcrPipeline';
import { AuditSessionContext } from './useAuditSession';

export function AuditSessionProvider({ children }: { children: ReactNode }) {
  const queue = useDocumentQueue();
  const ocr = useOcrPipeline();
  const selectedId = queue.selectedDocument?.id ?? null;

  const documentLabelsById = useMemo(() => {
    const out: Record<string, string> = {};
    for (const d of queue.documents) {
      out[d.id] = d.name;
    }
    return out;
  }, [queue.documents]);

  const extraction = useExtractedDocument(selectedId, documentLabelsById);

  const value = useMemo(() => ({ queue, ocr, extraction }), [queue, ocr, extraction]);

  return <AuditSessionContext.Provider value={value}>{children}</AuditSessionContext.Provider>;
}
