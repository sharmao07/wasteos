import { describe, expect, it } from 'vitest';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, validateScanImageBytes } from '@/lib/image-validation';
import { InMemoryRateLimiter } from '@/lib/rate-limit';

describe('scan image validation and rate limiting', () => {
  it('accepts valid JPEG, PNG, and WebP signatures', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 4, 5, 6, 7]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

    expect(validateScanImageBytes(jpeg, 'image/jpeg').mimeType).toBe('image/jpeg');
    expect(validateScanImageBytes(png, 'image/png').mimeType).toBe('image/png');
    expect(validateScanImageBytes(webp, 'image/webp').mimeType).toBe('image/webp');
  });

  it('rejects empty, oversized, spoofed, and unsupported uploads', () => {
    expect(() => validateScanImageBytes(new Uint8Array(0), 'image/jpeg')).toThrowError(
      ImageValidationError
    );

    const oversized = new Uint8Array(MAX_SCAN_IMAGE_BYTES + 1);
    oversized.set([0xff, 0xd8, 0xff, 0xe0], 0);
    expect(() => validateScanImageBytes(oversized, 'image/jpeg')).toThrow(/5 MB/i);

    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(() => validateScanImageBytes(svgBytes, 'image/svg+xml')).toThrow(/Unsupported/i);
    expect(() => validateScanImageBytes(svgBytes, 'image/png')).toThrow(/valid JPEG, PNG, or WebP/i);

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(() => validateScanImageBytes(png, 'image/jpeg')).toThrow(/does not match/i);
  });

  it('rate-limits excessive scan requests per user', () => {
    const limiter = new InMemoryRateLimiter(2, 60_000);
    expect(limiter.check('u1', 1000).allowed).toBe(true);
    expect(limiter.check('u1', 2000).allowed).toBe(true);
    const blocked = limiter.check('u1', 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(limiter.check('u2', 3000).allowed).toBe(true);
  });
});
