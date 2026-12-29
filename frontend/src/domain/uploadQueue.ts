import {
  DEFAULT_UPLOAD_LIMITS,
  FULL_CROP_RECT,
  clampCropRect,
  normalizeRotationDeg,
  type CropRect,
  type DocumentKind,
  type SupportedMime,
} from './fileValidation';

export type DocumentQueueStatus = 'ready' | 'error';

export interface QueuedDocument {
  id: string;
  name: string;
  sizeBytes: number;
  mime: SupportedMime;
  kind: DocumentKind;
  contentSignature: string;
  originalUrl: string;
  previewUrl: string;
  rotationDeg: 0 | 90 | 180 | 270;
  cropRect: CropRect;
  widthPx: number | null;
  heightPx: number | null;
  isSample: boolean;
  status: DocumentQueueStatus;
}

export interface UploadQueueState {
  order: string[];
  byId: Record<string, QueuedDocument>;
  signatures: string[];
  selectedId: string | null;
}

export interface QueueTransitionResult {
  state: UploadQueueState;
  revokedUrls: string[];
  notice?: {
    kind: 'duplicate' | 'batch_limit';
    message: string;
  };
}

export function createEmptyQueueState(): UploadQueueState {
  return {
    order: [],
    byId: {},
    signatures: [],
    selectedId: null,
  };
}

export function enqueueDocument(
  state: UploadQueueState,
  doc: Omit<QueuedDocument, 'rotationDeg' | 'cropRect' | 'status'>,
  maxBatchFiles: number = DEFAULT_UPLOAD_LIMITS.maxBatchFiles,
): QueueTransitionResult {
  if (state.signatures.includes(doc.contentSignature)) {
    return {
      state,
      revokedUrls: [doc.originalUrl, doc.previewUrl].filter((u, idx, arr) => u && arr.indexOf(u) === idx),
      notice: {
        kind: 'duplicate',
        message: `${doc.name} is already in your upload queue (duplicate skipped).`,
      },
    };
  }

  if (state.order.length >= maxBatchFiles) {
    return {
      state,
      revokedUrls: [doc.originalUrl, doc.previewUrl].filter((u, idx, arr) => u && arr.indexOf(u) === idx),
      notice: {
        kind: 'batch_limit',
        message: `Queue limit reached (${maxBatchFiles} files max). Remove a document before adding ${doc.name}.`,
      },
    };
  }

  const queued: QueuedDocument = {
    ...doc,
    rotationDeg: 0,
    cropRect: { ...FULL_CROP_RECT },
    status: 'ready',
  };

  return {
    state: {
      order: [...state.order, doc.id],
      byId: { ...state.byId, [doc.id]: queued },
      signatures: [...state.signatures, doc.contentSignature],
      selectedId: state.selectedId ?? doc.id,
    },
    revokedUrls: [],
  };
}

export function removeDocument(state: UploadQueueState, id: string): QueueTransitionResult {
  const existing = state.byId[id];
  if (!existing) {
    return { state, revokedUrls: [] };
  }

  const nextById = { ...state.byId };
  delete nextById[id];

  const nextOrder = state.order.filter((itemId) => itemId !== id);
  const nextSignatures = state.signatures.filter((sig) => sig !== existing.contentSignature);
  const nextSelectedId =
    state.selectedId === id ? (nextOrder[0] ?? null) : state.selectedId;

  const urls = [existing.originalUrl, existing.previewUrl].filter(
    (u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx,
  );

  return {
    state: {
      order: nextOrder,
      byId: nextById,
      signatures: nextSignatures,
      selectedId: nextSelectedId,
    },
    revokedUrls: urls,
  };
}

export function clearQueue(state: UploadQueueState): QueueTransitionResult {
  const urls = new Set<string>();
  for (const id of state.order) {
    const doc = state.byId[id];
    if (doc) {
      if (doc.originalUrl) urls.add(doc.originalUrl);
      if (doc.previewUrl) urls.add(doc.previewUrl);
    }
  }
  return {
    state: createEmptyQueueState(),
    revokedUrls: Array.from(urls),
  };
}

export function selectDocument(state: UploadQueueState, id: string): UploadQueueState {
  if (!state.byId[id]) return state;
  return { ...state, selectedId: id };
}

export function rotateDocument(
  state: UploadQueueState,
  id: string,
  deltaDeg: 90 | -90,
): UploadQueueState {
  const existing = state.byId[id];
  if (!existing || existing.kind !== 'image') return state;

  const nextDoc: QueuedDocument = {
    ...existing,
    rotationDeg: normalizeRotationDeg(existing.rotationDeg + deltaDeg),
  };

  return {
    ...state,
    byId: { ...state.byId, [id]: nextDoc },
  };
}

export function applyDocumentCropResult(
  state: UploadQueueState,
  id: string,
  cropRect: CropRect,
  nextPreviewUrl: string,
  nextWidthPx: number | null,
  nextHeightPx: number | null,
): QueueTransitionResult {
  const existing = state.byId[id];
  if (!existing || existing.kind !== 'image') {
    return { state, revokedUrls: nextPreviewUrl ? [nextPreviewUrl] : [] };
  }

  const revokedUrls =
    existing.previewUrl && existing.previewUrl !== existing.originalUrl ? [existing.previewUrl] : [];

  const nextDoc: QueuedDocument = {
    ...existing,
    cropRect: clampCropRect(cropRect),
    previewUrl: nextPreviewUrl,
    rotationDeg: 0,
    widthPx: nextWidthPx,
    heightPx: nextHeightPx,
  };

  return {
    state: {
      ...state,
      byId: { ...state.byId, [id]: nextDoc },
    },
    revokedUrls,
  };
}

export function resetDocumentEdits(state: UploadQueueState, id: string): QueueTransitionResult {
  const existing = state.byId[id];
  if (!existing || existing.kind !== 'image') {
    return { state, revokedUrls: [] };
  }

  const revokedUrls =
    existing.previewUrl && existing.previewUrl !== existing.originalUrl ? [existing.previewUrl] : [];

  const nextDoc: QueuedDocument = {
    ...existing,
    previewUrl: existing.originalUrl,
    rotationDeg: 0,
    cropRect: { ...FULL_CROP_RECT },
  };

  return {
    state: {
      ...state,
      byId: { ...state.byId, [id]: nextDoc },
    },
    revokedUrls,
  };
}
