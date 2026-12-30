import { useCallback, useMemo, useState } from 'react';
import {
  createUndoRedoState,
  pushHistory,
  redoHistory,
  undoHistory,
  type ExtractedDocument,
  type ExtractedField,
  type LineItem,
  type UndoRedoState,
} from '../domain/extractionSchema';
import {
  getCurrencySpec,
  parseMoneyToMinorUnits,
  type CurrencyCode,
} from '../domain/monetary';
import type { OcrPageResult } from '../domain/ocrTypes';
import { extractStructuredDocument } from '../domain/structuredExtractor';

export type EditableTextFieldKey = 'merchant' | 'invoiceNumber' | 'date';
export type EditableMoneyFieldKey =
  | 'subtotalMinorUnits'
  | 'discountMinorUnits'
  | 'taxMinorUnits'
  | 'additionalChargesMinorUnits'
  | 'totalMinorUnits';

export interface LineItemPatch {
  description?: string;
  quantity?: number;
  unitPriceMinorUnits?: number | null;
  totalMinorUnits?: number | null;
}

export function useExtractedDocument(selectedDocumentId: string | null) {
  const [historiesByDocId, setHistoriesByDocId] = useState<
    Record<string, UndoRedoState<ExtractedDocument>>
  >({});

  const activeHistory = selectedDocumentId ? historiesByDocId[selectedDocumentId] ?? null : null;
  const extractedDoc = activeHistory?.present ?? null;

  const allExtractedDocs = useMemo(() => {
    const out: Record<string, ExtractedDocument> = {};
    for (const [docId, hist] of Object.entries(historiesByDocId)) {
      out[docId] = hist.present;
    }
    return out;
  }, [historiesByDocId]);

  const extractFromPages = useCallback(
    (documentId: string, pages: OcrPageResult[]): ExtractedDocument => {
      // Combine all pages' OCR text; keep page-1 word coordinates aligned with active preview.
      const primaryWords = pages[0]?.words ?? [];
      const fullText = pages.map((page) => page.text).join('\n');
      const extracted = extractStructuredDocument(documentId, primaryWords, fullText);
      setHistoriesByDocId((prev) => ({
        ...prev,
        [documentId]: createUndoRedoState(extracted, 50),
      }));
      return extracted;
    },
    [],
  );

  const commitForSelected = useCallback(
    (updater: (current: ExtractedDocument) => ExtractedDocument) => {
      if (!selectedDocumentId) return;
      setHistoriesByDocId((prev) => {
        const hist = prev[selectedDocumentId];
        if (!hist) return prev;
        const nextDoc = updater(hist.present);
        return {
          ...prev,
          [selectedDocumentId]: pushHistory(hist, nextDoc),
        };
      });
    },
    [selectedDocumentId],
  );

  const updateTextField = useCallback(
    (field: EditableTextFieldKey, value: string) => {
      commitForSelected((doc) => {
        const trimmed = value;
        const existing = doc[field];
        const nextField: ExtractedField<string> = {
          ...existing,
          value: trimmed.trim().length > 0 ? trimmed : null,
          rawText: trimmed,
          confidence: trimmed.trim().length > 0 ? 1 : 0,
          source: trimmed.trim().length > 0 ? 'user' : 'missing',
          editedByUser: true,
        };
        return { ...doc, [field]: nextField };
      });
    },
    [commitForSelected],
  );

  const updateMoneyField = useCallback(
    (field: EditableMoneyFieldKey, rawInput: string): boolean => {
      if (!selectedDocumentId || !extractedDoc) return false;
      const trimmed = rawInput.trim();
      if (trimmed.length === 0) {
        commitForSelected((doc) => ({
          ...doc,
          [field]: {
            ...doc[field],
            value: null,
            rawText: '',
            confidence: 0,
            source: 'missing',
            editedByUser: true,
          },
        }));
        return true;
      }

      const parsed = parseMoneyToMinorUnits(trimmed, extractedDoc.currencyScale);
      if (parsed === null) return false;

      commitForSelected((doc) => ({
        ...doc,
        [field]: {
          ...doc[field],
          value: parsed,
          rawText: trimmed,
          confidence: 1,
          source: 'user',
          editedByUser: true,
        },
      }));
      return true;
    },
    [commitForSelected, extractedDoc, selectedDocumentId],
  );

  const updateCurrency = useCallback(
    (currency: CurrencyCode) => {
      const spec = getCurrencySpec(currency);
      commitForSelected((doc) => ({
        ...doc,
        currency,
        currencyScale: spec.scale,
      }));
    },
    [commitForSelected],
  );

  const addLineItem = useCallback(() => {
    commitForSelected((doc) => {
      const nextItem: LineItem = {
        id: `li_user_${Date.now()}_${doc.lineItems.length + 1}`,
        description: 'New item',
        quantity: 1,
        unitPriceMinorUnits: null,
        totalMinorUnits: 0,
        confidence: 1,
        bbox: null,
        editedByUser: true,
      };
      return {
        ...doc,
        lineItems: [...doc.lineItems, nextItem],
      };
    });
  }, [commitForSelected]);

  const updateLineItem = useCallback(
    (itemId: string, patch: LineItemPatch) => {
      commitForSelected((doc) => ({
        ...doc,
        lineItems: doc.lineItems.map((item) =>
          item.id === itemId
            ? {
                ...item,
                ...patch,
                confidence: 1,
                editedByUser: true,
              }
            : item,
        ),
      }));
    },
    [commitForSelected],
  );

  const removeLineItem = useCallback(
    (itemId: string) => {
      commitForSelected((doc) => ({
        ...doc,
        lineItems: doc.lineItems.filter((item) => item.id !== itemId),
      }));
    },
    [commitForSelected],
  );

  const undo = useCallback(() => {
    if (!selectedDocumentId) return;
    setHistoriesByDocId((prev) => {
      const hist = prev[selectedDocumentId];
      if (!hist) return prev;
      return {
        ...prev,
        [selectedDocumentId]: undoHistory(hist),
      };
    });
  }, [selectedDocumentId]);

  const redo = useCallback(() => {
    if (!selectedDocumentId) return;
    setHistoriesByDocId((prev) => {
      const hist = prev[selectedDocumentId];
      if (!hist) return prev;
      return {
        ...prev,
        [selectedDocumentId]: redoHistory(hist),
      };
    });
  }, [selectedDocumentId]);

  const clearDocument = useCallback((documentId: string) => {
    setHistoriesByDocId((prev) => {
      if (!(documentId in prev)) return prev;
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
  }, []);

  const clearAllExtracted = useCallback(() => {
    setHistoriesByDocId({});
  }, []);

  return {
    extractedDoc,
    allExtractedDocs,
    canUndo: (activeHistory?.past.length ?? 0) > 0,
    canRedo: (activeHistory?.future.length ?? 0) > 0,
    extractFromPages,
    updateTextField,
    updateMoneyField,
    updateCurrency,
    addLineItem,
    updateLineItem,
    removeLineItem,
    undo,
    redo,
    clearDocument,
    clearAllExtracted,
  };
}
