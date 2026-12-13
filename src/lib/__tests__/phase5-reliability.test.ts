import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getIntegrationStatus } from '@/lib/env';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, validateScanImageBytes } from '@/lib/image-validation';
import { isValidTransition } from '@/lib/lifecycle';
import { mapRpcErrorStatus } from '@/lib/reloop-service';
import { normalizeDetectedItems } from '@/lib/scan-schema';

describe('Phase 5 Reliability & Security Regression Suite', () => {
  it('normalizes ambiguous and out-of-range Gemini payloads safely', () => {
    const items = normalizeDetectedItems({
      items: [
        {
          label: 'Ambiguous Wrapper',
          box_2d: [-10, 10, 1015, 990],
          materials: ['plastic'],
          materialKey: 'not_a_real_key',
          aiCategory: 'invalid_category',
          condition: 'clean',
          confidence: 1.8,
          explanation: 'Low certainty',
          uncertain: true,
          contaminationFlags: [],
          hazards: [],
          estimatedWeightKg: 0.05,
        },
      ],
    });

    expect(items).toHaveLength(1);
    expect(items[0].materialKey).toBe('unknown');
    expect(items[0].aiCategory).toBe('uncertain');
    expect(items[0].confidence).toBeLessThanOrEqual(1);
    expect(items[0].box_2d[0]).toBe(0);
    expect(items[0].box_2d[2]).toBe(1000);

    expect(() =>
      normalizeDetectedItems({
        items: [
          {
            label: 'Bad Box',
            box_2d: [-100, 10, 1200, 990],
            materials: ['plastic'],
            materialKey: 'unknown',
            aiCategory: 'uncertain',
            condition: 'clean',
            confidence: 0.4,
            explanation: 'Out of bounds',
            uncertain: true,
            contaminationFlags: [],
            hazards: [],
            estimatedWeightKg: 0.1,
          },
        ],
      })
    ).toThrow();
  });

  it('rejects oversized (>5 MB) and magic-byte spoofed images', () => {
    const oversized = new Uint8Array(MAX_SCAN_IMAGE_BYTES + 1);
    expect(() => validateScanImageBytes(oversized, 'image/jpeg')).toThrow(ImageValidationError);

    const spoofed = new TextEncoder().encode('not-actually-a-jpeg-file');
    expect(() => validateScanImageBytes(spoofed, 'image/jpeg')).toThrow(ImageValidationError);
  });

  it('maps concurrent claim conflicts to 409 and blocks invalid recovery transitions', () => {
    expect(mapRpcErrorStatus('Listing is already claimed or unavailable.')).toBe(409);
    expect(mapRpcErrorStatus('Forbidden: only partner or admin can claim.')).toBe(403);
    expect(isValidTransition('listed', 'recovered')).toBe(false);
    expect(isValidTransition('recovered', 'claimed')).toBe(false);
    expect(isValidTransition('collected', 'recovered')).toBe(true);
  });

  it('verifies the 30-image evaluation dataset manifest and image files on disk', () => {
    const rootDir = process.cwd();
    const manifestPath = path.join(rootDir, 'eval/dataset/manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Array<{
      id: string;
      filePath: string;
      license: string;
      source: string;
      expectedCategory: string;
      multiObject: boolean;
    }>;

    expect(manifest).toHaveLength(30);
    expect(manifest.some((m) => m.expectedCategory === 'e_waste')).toBe(true);
    expect(manifest.some((m) => m.expectedCategory === 'uncertain')).toBe(true);
    expect(manifest.some((m) => m.multiObject)).toBe(true);

    for (const entry of manifest) {
      expect(entry.license.length).toBeGreaterThan(0);
      expect(entry.source.length).toBeGreaterThan(0);
      const abs = path.join(rootDir, entry.filePath);
      expect(fs.existsSync(abs)).toBe(true);
      expect(fs.statSync(abs).size).toBeGreaterThan(1000);
    }
  });

  it('never leaks raw API keys or service-role tokens in getIntegrationStatus', () => {
    const serialized = JSON.stringify(
      getIntegrationStatus({
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-public-key-123456',
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_do_not_leak_123456',
        GEMINI_API_KEY: 'AIzaSyDoNotLeakThisKey123456',
      })
    );
    expect(serialized).not.toContain('sb_secret_do_not_leak_123456');
    expect(serialized).not.toContain('AIzaSyDoNotLeakThisKey123456');
  });
});
