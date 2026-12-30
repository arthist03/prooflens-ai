import type { CurrencyCode } from './monetary';
import type { NormalizedBbox } from './ocrTypes';

export type FieldSource = 'ocr' | 'user' | 'missing';

export interface ExtractedField<T> {
  value: T | null;
  rawText: string;
  confidence: number;
  source: FieldSource;
  editedByUser: boolean;
  bbox: NormalizedBbox | null;
  note?: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceMinorUnits: number | null;
  totalMinorUnits: number | null;
  confidence: number;
  bbox: NormalizedBbox | null;
  editedByUser: boolean;
}

export interface ExtractedDocument {
  documentId: string;
  currency: CurrencyCode;
  currencyScale: 0 | 2 | 3;
  merchant: ExtractedField<string>;
  invoiceNumber: ExtractedField<string>;
  date: ExtractedField<string>;
  subtotalMinorUnits: ExtractedField<number>;
  discountMinorUnits: ExtractedField<number>;
  taxMinorUnits: ExtractedField<number>;
  additionalChargesMinorUnits: ExtractedField<number>;
  totalMinorUnits: ExtractedField<number>;
  lineItems: LineItem[];
  taxComponents: Array<{ label: string; amountMinorUnits: number; bbox: NormalizedBbox | null }>;
}

export interface UndoRedoState<T> {
  past: T[];
  present: T;
  future: T[];
  maxDepth: number;
}

export function createUndoRedoState<T>(initial: T, maxDepth = 50): UndoRedoState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    maxDepth,
  };
}

export function pushHistory<T>(history: UndoRedoState<T>, nextPresent: T): UndoRedoState<T> {
  const nextPast = [...history.past, history.present];
  if (nextPast.length > history.maxDepth) {
    nextPast.shift();
  }
  return {
    ...history,
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

export function undoHistory<T>(history: UndoRedoState<T>): UndoRedoState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) return history;
  return {
    ...history,
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: UndoRedoState<T>): UndoRedoState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  if (next === undefined) return history;
  return {
    ...history,
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}
