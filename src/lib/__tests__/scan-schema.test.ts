import { describe, expect, it } from 'vitest';
import {
  boxToPercentageRect,
  normalizeDetectedItems,
  validateAndClampBox,
} from '@/lib/scan-schema';

describe('scan schema and bounding boxes', () => {
  it('validates and clamps minor out-of-range edges to [0, 1000]', () => {
    expect(validateAndClampBox([-8, 12, 1006, 995])).toEqual([0, 12, 1000, 995]);
  });

  it('rejects inverted, degenerate, or far-out-of-bounds bounding boxes', () => {
    expect(() => validateAndClampBox([800, 100, 200, 500])).toThrow(/inverted/i);
    expect(() => validateAndClampBox([100, 700, 400, 200])).toThrow(/inverted/i);
    expect(() => validateAndClampBox([100, 100, 102, 400])).toThrow(/too small/i);
    expect(() => validateAndClampBox([-100, 100, 500, 500])).toThrow(/outside/i);
    expect(() => validateAndClampBox([Number.NaN, 100, 500, 500])).toThrow(/finite/i);
  });

  it('scales normalized [ymin, xmin, ymax, xmax] boxes to exact CSS percentage rects', () => {
    expect(boxToPercentageRect([180, 300, 780, 660])).toEqual({
      topPct: 18,
      leftPct: 30,
      widthPct: 36,
      heightPct: 60,
    });
  });

  it('normalizes valid multi-object payloads, caps max objects, and flags unknown/low-confidence', () => {
    const items = normalizeDetectedItems(
      {
        items: [
          {
            label: 'Aluminum Can',
            box_2d: [100, 100, 400, 300],
            materials: ['aluminum'],
            materialKey: 'aluminum_can',
            aiCategory: 'recyclable',
            condition: 'clean',
            confidence: 0.94,
            explanation: 'Silver beverage can.',
            uncertain: false,
            contaminationFlags: [],
            hazards: [],
            estimatedWeightKg: 0.015,
          },
          {
            label: 'Blurry Wrapper',
            box_2d: [420, 350, 700, 650],
            materials: ['plastic film'],
            materialKey: 'unknown',
            aiCategory: 'general_waste',
            condition: 'clean',
            confidence: 0.55,
            explanation: 'Unclear laminated film.',
            uncertain: false,
            contaminationFlags: [],
            hazards: [],
            estimatedWeightKg: 0.01,
          },
          {
            label: 'Third Item Over Limit',
            box_2d: [100, 700, 500, 900],
            materials: ['cardboard'],
            materialKey: 'cardboard_paper',
            aiCategory: 'recyclable',
            condition: 'clean',
            confidence: 0.9,
            explanation: 'Extra carton.',
            uncertain: false,
            contaminationFlags: [],
            hazards: [],
            estimatedWeightKg: 0.1,
          },
        ],
      },
      2
    );

    expect(items).toHaveLength(2);
    expect(items[0].id).toBe('det-1');
    expect(items[1].aiCategory).toBe('uncertain');
    expect(items[1].uncertain).toBe(true);
  });

  it('rejects malformed detection payloads', () => {
    expect(() => normalizeDetectedItems({ badKey: [] })).toThrow(/Malformed detection payload/i);
  });
});
