import { describe, expect, it } from 'vitest';
import {
  applyDocumentCropResult,
  clearQueue,
  createEmptyQueueState,
  enqueueDocument,
  removeDocument,
  resetDocumentEdits,
  rotateDocument,
} from '../domain/uploadQueue';

function makeDoc(id: string, sig: string) {
  return {
    id,
    name: `${id}.png`,
    sizeBytes: 1024,
    mime: 'image/png' as const,
    kind: 'image' as const,
    contentSignature: sig,
    originalUrl: `blob:orig-${id}`,
    previewUrl: `blob:orig-${id}`,
    widthPx: 800,
    heightPx: 1000,
    isSample: false,
  };
}

describe('uploadQueue state machine', () => {
  it('enqueues unique documents in FIFO order and rejects duplicates while revoking URLs', () => {
    let state = createEmptyQueueState();
    const res1 = enqueueDocument(state, makeDoc('d1', 'hash1'));
    state = res1.state;
    expect(state.order).toEqual(['d1']);
    expect(state.selectedId).toBe('d1');

    const dup = enqueueDocument(state, makeDoc('d2', 'hash1'));
    expect(dup.state.order).toEqual(['d1']);
    expect(dup.notice?.kind).toBe('duplicate');
    expect(dup.revokedUrls).toEqual(['blob:orig-d2']);
  });

  it('enforces max batch limits and returns revoked URLs for rejected files', () => {
    let state = createEmptyQueueState();
    state = enqueueDocument(state, makeDoc('d1', 'h1'), 2).state;
    state = enqueueDocument(state, makeDoc('d2', 'h2'), 2).state;

    const over = enqueueDocument(state, makeDoc('d3', 'h3'), 2);
    expect(over.state.order).toEqual(['d1', 'd2']);
    expect(over.notice?.kind).toBe('batch_limit');
    expect(over.revokedUrls).toEqual(['blob:orig-d3']);
  });

  it('rotates, applies crop with old preview revocation, resets, removes, and clears cleanly', () => {
    let state = enqueueDocument(createEmptyQueueState(), makeDoc('d1', 'h1')).state;
    state = enqueueDocument(state, makeDoc('d2', 'h2')).state;

    state = rotateDocument(state, 'd1', -90);
    expect(state.byId['d1']?.rotationDeg).toBe(270);

    const cropped = applyDocumentCropResult(
      state,
      'd1',
      { xPct: 10, yPct: 10, widthPct: 80, heightPct: 80 },
      'blob:crop-d1',
      640,
      800,
    );
    state = cropped.state;
    expect(state.byId['d1']?.previewUrl).toBe('blob:crop-d1');
    expect(state.byId['d1']?.rotationDeg).toBe(0);
    expect(cropped.revokedUrls).toEqual([]);

    const reset = resetDocumentEdits(state, 'd1');
    state = reset.state;
    expect(reset.revokedUrls).toEqual(['blob:crop-d1']);
    expect(state.byId['d1']?.previewUrl).toBe('blob:orig-d1');

    const removed = removeDocument(state, 'd1');
    state = removed.state;
    expect(removed.revokedUrls).toEqual(['blob:orig-d1']);
    expect(state.selectedId).toBe('d2');

    const cleared = clearQueue(state);
    expect(cleared.state.order).toEqual([]);
    expect(cleared.revokedUrls).toEqual(['blob:orig-d2']);
  });
});
