import { describe, expect, it } from 'vitest';
import {
  applyAdaptiveThreshold,
  applyGlobalThreshold,
  assessImageQuality,
  computeOtsuThreshold,
  computeTargetDimensions,
  grayscaleToRgba,
  medianFilter3x3,
  percentileContrastStretch,
  preprocessImageBuffer,
  resizeGrayscaleBilinear,
  rgbaToGrayscale,
} from '../domain/imageProcessing';

function naiveAdaptiveThreshold(
  gray: Uint8Array,
  width: number,
  height: number,
  radius: number,
  biasOffset: number,
): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          sum += gray[ny * width + nx] ?? 0;
          count++;
        }
      }
      const mean = sum / count;
      out[y * width + x] = (gray[y * width + x] ?? 0) < mean - biasOffset ? 0 : 255;
    }
  }
  return out;
}

describe('imageProcessing CV algorithms', () => {
  it('converts RGBA to luminance grayscale and back identically', () => {
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255, // red -> ~76
      0, 255, 0, 255, // green -> ~150
      0, 0, 255, 255, // blue -> ~29
      255, 255, 255, 255, // white -> 255
    ]);
    const gray = rgbaToGrayscale(rgba, 2, 2);
    expect(Array.from(gray)).toEqual([76, 150, 29, 255]);

    const packed = grayscaleToRgba(gray);
    expect(packed[0]).toBe(76);
    expect(packed[3]).toBe(255);
  });

  it('scores sharp vs blurred/dark images accurately via Laplacian variance', () => {
    const w = 32;
    const h = 32;
    const sharp = new Uint8Array(w * h);
    const flatDark = new Uint8Array(w * h).fill(30);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        sharp[y * w + x] = (x + y) % 2 === 0 ? 240 : 20;
      }
    }

    const qSharp = assessImageQuality(sharp, w, h);
    const qDark = assessImageQuality(flatDark, w, h);

    expect(qSharp.laplacianVariance).toBeGreaterThan(1000);
    expect(qDark.laplacianVariance).toBe(0);
    expect(qDark.rating).toBe('poor');
    expect(qDark.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('removes isolated salt-and-pepper noise via 3x3 median filter', () => {
    const noisy = new Uint8Array(25).fill(200);
    noisy[12] = 0; // single salt/pepper pixel at center (2,2)
    const cleaned = medianFilter3x3(noisy, 5, 5);
    expect(cleaned[12]).toBe(200);
  });

  it('matches integral-image adaptive threshold against naive O(W*H*r^2) reference exactly', () => {
    const w = 24;
    const h = 20;
    const img = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Uneven lighting gradient + dark text stripe
        const bg = 120 + x * 4 + y * 2;
        img[y * w + x] = y >= 8 && y <= 11 && x >= 5 && x <= 18 ? bg - 45 : bg;
      }
    }

    const fast = applyAdaptiveThreshold(img, w, h, 4, 10);
    const reference = naiveAdaptiveThreshold(img, w, h, 4, 10);
    expect(Array.from(fast)).toEqual(Array.from(reference));
  });

  it('computes Otsu threshold on bimodal distribution and stretches low contrast', () => {
    const bimodal = new Uint8Array(200);
    bimodal.fill(40, 0, 100);
    bimodal.fill(210, 100, 200);
    const t = computeOtsuThreshold(bimodal);
    expect(t).toBeGreaterThanOrEqual(40);
    expect(t).toBeLessThan(210);

    const binary = applyGlobalThreshold(bimodal, t);
    expect(binary[0]).toBe(0);
    expect(binary[150]).toBe(255);

    const faded = new Uint8Array(100);
    for (let i = 0; i < 100; i++) faded[i] = 100 + Math.floor(i / 4);
    const stretched = percentileContrastStretch(faded);
    expect(Math.min(...stretched)).toBe(0);
    expect(Math.max(...stretched)).toBe(255);
  });

  it('resizes cleanly and runs full preprocessImageBuffer pipeline', () => {
    const dims = computeTargetDimensions(3600, 2400, 1800, 600);
    expect(dims).toEqual({ width: 1800, height: 1200 });

    const resized = resizeGrayscaleBilinear(new Uint8Array([0, 255, 0, 255]), 2, 2, 4, 4);
    expect(resized.length).toBe(16);

    const rgba = new Uint8ClampedArray(20 * 20 * 4).fill(220);
    for (let i = 0; i < 20 * 20; i++) rgba[i * 4 + 3] = 255;
    const out = preprocessImageBuffer(rgba, 20, 20, {
      minHeightForOcr: 20,
      thresholdMethod: 'otsu',
    });
    expect(out.width).toBe(20);
    expect(out.height).toBe(20);
    expect(out.rgba.length).toBe(20 * 20 * 4);
  });
});
