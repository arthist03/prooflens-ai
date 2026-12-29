import { describe, expect, it } from 'vitest';
import {
  clampCropRect,
  detectFileSignature,
  formatFileSize,
  normalizeRotationDeg,
  validateFileHeaderAndLimits,
} from '../domain/fileValidation';

describe('fileValidation domain module', () => {
  it('detects PNG, JPEG, WebP, and PDF magic bytes accurately', () => {
    expect(detectFileSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(detectFileSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(
      detectFileSignature(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]),
      ),
    ).toBe('image/webp');
    expect(detectFileSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe('application/pdf');
  });

  it('rejects disguised non-image payloads even when named .png', () => {
    const htmlPayload = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    const result = validateFileHeaderAndLimits(
      { name: 'fake_receipt.png', size: htmlPayload.length, declaredType: 'image/png' },
      htmlPayload,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('UNSUPPORTED_FILE');
    }
  });

  it('rejects empty and oversized files', () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const empty = validateFileHeaderAndLimits(
      { name: 'empty.png', size: 0, declaredType: 'image/png' },
      pngBytes,
    );
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.code).toBe('EMPTY_FILE');

    const huge = validateFileHeaderAndLimits(
      { name: 'huge.png', size: 11 * 1024 * 1024, declaredType: 'image/png' },
      pngBytes,
    );
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.code).toBe('FILE_TOO_LARGE');
  });

  it('normalizes rotation angles and clamps crop rectangles safely', () => {
    expect(normalizeRotationDeg(-90)).toBe(270);
    expect(normalizeRotationDeg(360)).toBe(0);
    expect(normalizeRotationDeg(450)).toBe(90);

    expect(clampCropRect({ xPct: 95, yPct: -5, widthPct: 50, heightPct: 3 })).toEqual({
      xPct: 90,
      yPct: 0,
      widthPct: 10,
      heightPct: 10,
    });
    expect(formatFileSize(1536)).toBe('1.5 KB');
  });
});
