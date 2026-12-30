import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OcrCancelledError, OcrWorkerClient } from '../services/ocrWorkerClient';

class MockWorker {
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: ErrorEvent) => void) | null = null;
  public terminated = false;
  public lastPosted: unknown = null;

  public postMessage(msg: unknown) {
    this.lastPosted = msg;
  }

  public terminate() {
    this.terminated = true;
  }
}

describe('OcrWorkerClient lifecycle & cancellation', () => {
  const createdWorkers: MockWorker[] = [];
  const OriginalWorker = globalThis.Worker;

  beforeEach(() => {
    createdWorkers.length = 0;
    globalThis.Worker = vi.fn(() => {
      const w = new MockWorker();
      createdWorkers.push(w);
      return w as unknown as Worker;
    }) as unknown as typeof Worker;
  });

  afterEach(() => {
    globalThis.Worker = OriginalWorker;
  });

  it('streams progress and resolves OCR page result from worker message', async () => {
    const client = new OcrWorkerClient();
    const progressEvents: number[] = [];

    const promise = client.runPage({
      jobId: 'job_1',
      pageNumber: 1,
      totalPages: 1,
      rgbaBuffer: new ArrayBuffer(16),
      width: 2,
      height: 2,
      mode: 'preprocessed',
      thresholdMethod: 'adaptive',
      onProgress: (ev) => progressEvents.push(ev.progressPct),
    });

    const worker = createdWorkers[0]!;
    worker.onmessage?.({
      data: {
        type: 'progress',
        jobId: 'job_1',
        stage: 'recognizing',
        progressPct: 60,
        pageNumber: 1,
        totalPages: 1,
      },
    } as MessageEvent);

    worker.onmessage?.({
      data: {
        type: 'result',
        jobId: 'job_1',
        pageNumber: 1,
        mode: 'preprocessed',
        thresholdMethod: 'adaptive',
        text: 'Total $42.80',
        meanConfidence: 0.91,
        words: [],
        quality: {
          width: 2,
          height: 2,
          meanBrightness: 200,
          contrastStdDev: 40,
          laplacianVariance: 100,
          rating: 'good',
          warnings: [],
        },
        preprocessMs: 12,
        ocrMs: 340,
      },
    } as MessageEvent);

    const res = await promise;
    expect(progressEvents).toEqual([60]);
    expect(res.text).toBe('Total $42.80');
    client.terminate();
    expect(worker.terminated).toBe(true);
  });

  it('terminates the active worker immediately and rejects with OcrCancelledError on cancel', async () => {
    const client = new OcrWorkerClient();
    const promise = client.runPage({
      jobId: 'job_cancel',
      pageNumber: 1,
      totalPages: 1,
      rgbaBuffer: new ArrayBuffer(16),
      width: 2,
      height: 2,
      mode: 'original',
      thresholdMethod: 'otsu',
    });

    const worker = createdWorkers[0]!;
    client.cancelActiveJob();

    await expect(promise).rejects.toBeInstanceOf(OcrCancelledError);
    expect(worker.terminated).toBe(true);
  });
});
