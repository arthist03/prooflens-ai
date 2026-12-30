import { describe, expect, it } from 'vitest';
import {
  computeMeanWordConfidence,
  normalizeTesseractWords,
  type RawTesseractBlockLike,
} from '../domain/ocrTypes';

describe('ocrTypes bounding box & confidence normalization', () => {
  it('flattens blocks into clamped [0..1] word boxes and ignores blank tokens', () => {
    const blocks: RawTesseractBlockLike[] = [
      {
        paragraphs: [
          {
            lines: [
              {
                words: [
                  {
                    text: 'Total',
                    confidence: 92.4,
                    bbox: { x0: 100, y0: 200, x1: 200, y1: 240 },
                  },
                  {
                    text: '   ',
                    confidence: 10,
                    bbox: { x0: 0, y0: 0, x1: 10, y1: 10 },
                  },
                  {
                    text: '$42.80',
                    confidence: 88,
                    bbox: { x0: 850, y0: 200, x1: 1100, y1: 250 },
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const words = normalizeTesseractWords(blocks, 1000, 1000);
    expect(words).toHaveLength(2);
    expect(words[0]).toEqual({
      text: 'Total',
      confidence: 0.924,
      bbox: { x: 0.1, y: 0.2, w: 0.1, h: 0.04 },
    });
    expect(words[1]?.bbox.x).toBe(0.85);
    expect(words[1]?.bbox.w).toBe(0.15); // clamped at x1 = 1000 -> 1.0
    expect(computeMeanWordConfidence(words, 50)).toBe(0.902);
  });

  it('handles empty blocks safely using fallback confidence', () => {
    expect(normalizeTesseractWords(null, 500, 500)).toEqual([]);
    expect(computeMeanWordConfidence([], 76.5)).toBe(0.765);
  });
});
