import { useCallback, useMemo, useState } from 'react';
import { findDuplicatesForAll } from '../domain/duplicateDetector';
import type { AuditExportRecord } from '../domain/exportFormatter';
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
import {
  verifyExtractedDocument,
  type TaxCalculationMode,
  type VerificationSummary,
} from '../domain/verificationEngine';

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

export function useExtractedDocument(
  selectedDocumentId: string | null,
  documentLabelsById: Record<string, string> = {},
) {
  const [historiesByDocId, setHistoriesByDocId] = useState<
    Record<string, UndoRedoState<ExtractedDocument>>
  >({});
  const [originalSnapshotsByDocId, setOriginalSnapshotsByDocId] = useState<
    Record<string, ExtractedDocument>
  >({});
  const [taxModeByDocId, setTaxModeByDocId] = useState<Record<string, TaxCalculationMode>>({});
  const [confirmationByDocId, setConfirmationByDocId] = useState<
    Record<string, { confirmed: boolean; note: string | null }>
  >({});

  const activeHistory = selectedDocumentId ? historiesByDocId[selectedDocumentId] ?? null : null;
  const extractedDoc = activeHistory?.present ?? null;
  const originalSnapshot = selectedDocumentId
    ? originalSnapshotsByDocId[selectedDocumentId] ?? null
    : null;
  const taxMode: TaxCalculationMode =
    (selectedDocumentId ? taxModeByDocId[selectedDocumentId] : undefined) ?? 'auto';
  const confirmation = selectedDocumentId ? confirmationByDocId[selectedDocumentId] : undefined;

  const allExtractedDocs = useMemo(() => {
    const out: Record<string, ExtractedDocument> = {};
    for (const [docId, hist] of Object.entries(historiesByDocId)) {
      out[docId] = hist.present;
    }
    return out;
  }, [historiesByDocId]);

  const duplicatesByDocId = useMemo(
    () => findDuplicatesForAll(Object.values(allExtractedDocs), documentLabelsById),
    [allExtractedDocs, documentLabelsById],
  );

  const verificationSummary: VerificationSummary | null = useMemo(() => {
    if (!extractedDoc) return null;
    return verifyExtractedDocument(extractedDoc, {
      taxMode,
      confirmedByUser: confirmation?.confirmed ?? false,
      confirmationNote: confirmation?.note ?? null,
      duplicates: duplicatesByDocId[extractedDoc.documentId] ?? [],
    });
  }, [extractedDoc, taxMode, confirmation, duplicatesByDocId]);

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
      setOriginalSnapshotsByDocId((prev) => ({
        ...prev,
        [documentId]: extracted,
      }));
      setConfirmationByDocId((prev) => {
        if (!(documentId in prev)) return prev;
        const next = { ...prev };
        delete next[documentId];
        return next;
      });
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

  const setTaxMode = useCallback(
    (mode: TaxCalculationMode) => {
      if (!selectedDocumentId) return;
      setTaxModeByDocId((prev) => ({ ...prev, [selectedDocumentId]: mode }));
    },
    [selectedDocumentId],
  );

  const setConfirmation = useCallback(
    (confirmed: boolean, note?: string) => {
      if (!selectedDocumentId) return;
      setConfirmationByDocId((prev) => ({
        ...prev,
        [selectedDocumentId]: { confirmed, note: note?.trim() || null },
      }));
    },
    [selectedDocumentId],
  );

  const clearDocument = useCallback((documentId: string) => {
    setHistoriesByDocId((prev) => {
      if (!(documentId in prev)) return prev;
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
    setOriginalSnapshotsByDocId((prev) => {
      if (!(documentId in prev)) return prev;
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
    setTaxModeByDocId((prev) => {
      if (!(documentId in prev)) return prev;
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
    setConfirmationByDocId((prev) => {
      if (!(documentId in prev)) return prev;
      const next = { ...prev };
      delete next[documentId];
      return next;
    });
  }, []);

  const clearAllExtracted = useCallback(() => {
    setHistoriesByDocId({});
    setOriginalSnapshotsByDocId({});
    setTaxModeByDocId({});
    setConfirmationByDocId({});
  }, []);

  const allAuditRecords: AuditExportRecord[] = useMemo(() => {
    return Object.values(allExtractedDocs).map((doc) => {
      const conf = confirmationByDocId[doc.documentId];
      const docTaxMode = taxModeByDocId[doc.documentId] ?? 'auto';
      const origTotal = originalSnapshotsByDocId[doc.documentId]?.totalMinorUnits.value ?? null;
      return {
        documentName: documentLabelsById[doc.documentId] ?? doc.documentId,
        extracted: doc,
        originalOcrTotalMinorUnits: origTotal,
        verification: verifyExtractedDocument(doc, {
          taxMode: docTaxMode,
          confirmedByUser: conf?.confirmed ?? false,
          confirmationNote: conf?.note ?? null,
          duplicates: duplicatesByDocId[doc.documentId] ?? [],
        }),
      };
    });
  }, [
    allExtractedDocs,
    confirmationByDocId,
    taxModeByDocId,
    originalSnapshotsByDocId,
    documentLabelsById,
    duplicatesByDocId,
  ]);

  return {
    extractedDoc,
    originalSnapshot,
    allExtractedDocs,
    allAuditRecords,
    duplicatesByDocId,
    verificationSummary,
    taxMode,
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
    setTaxMode,
    setConfirmation,
    clearDocument,
    clearAllExtracted,
  };
}
