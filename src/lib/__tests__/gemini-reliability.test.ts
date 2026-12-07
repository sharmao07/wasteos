import { describe, expect, it, vi } from 'vitest';
import {
  analyzeWasteImageWithGemini,
  GeminiScanError,
  type GenerateContentClientLike,
} from '@/lib/gemini';
import { ImageValidationError, MAX_SCAN_IMAGE_BYTES, validateScanImageBytes } from '@/lib/image-validation';
import { evaluateWasteRules } from '@/lib/rules-engine';
import type { Organization, WasteRule } from '@/lib/types';

const TEST_ORG: Organization = {
  id: 'org-1',
  slug: 'test-org',
  name: 'Test Facility',
  orgType: 'campus',
  region: 'IN',
  industrialComposting: true,
  strictContamination: true,
};

const TEST_RULES: WasteRule[] = [
  {
    id: 'r1',
    orgId: 'org-1',
    materialKey: 'pet_plastic',
    materialLabel: 'PET Plastic',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Rinse before binning.',
    sourceName: 'Test Policy',
    updatedAt: '2026-12-01',
  },
];

describe('Phase 6 Live AI Reliability & Fallback Regression', () => {
  it('parses markdown-fenced valid JSON from generateContent successfully', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: '```json\n{"items":[{"id":"1","label":"PET Bottle","box_2d":[100,100,500,500],"materials":["plastic"],"materialKey":"pet_plastic","aiCategory":"recyclable","condition":"clean","confidence":0.92,"explanation":"Clear bottle","uncertain":false,"contaminationFlags":[],"hazards":[],"estimatedWeightKg":0.03}]}\n```',
    });

    const result = await analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
      generateClient: { models: { generateContent } } as GenerateContentClientLike,
      model: 'gemini-3.5-flash-lite',
      sleepFn: async () => {},
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].materialKey).toBe('pet_plastic');
    expect(result.model).toBe('gemini-3.5-flash-lite');
  });

  it('retries transient 503 errors with bounded backoff and succeeds', async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('503 UNAVAILABLE'), { status: 503 }))
      .mockResolvedValueOnce({
        text: '{"items":[{"id":"1","label":"Cardboard","box_2d":[10,10,400,400],"materials":["cardboard"],"materialKey":"cardboard_paper","aiCategory":"recyclable","condition":"clean","confidence":0.88,"explanation":"Box","uncertain":false,"contaminationFlags":[],"hazards":[],"estimatedWeightKg":0.4}]}',
      });
    const sleepFn = vi.fn(async () => {});

    const result = await analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
      generateClient: { models: { generateContent } },
      maxRetries: 2,
      sleepFn,
    });

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(sleepFn).toHaveBeenCalledTimes(1);
    expect(result.items[0].materialKey).toBe('cardboard_paper');
  });

  it('does not retry invalid API key (401) or exhausted daily quota (limit: 0)', async () => {
    const authFail = vi.fn().mockRejectedValue(Object.assign(new Error('API key not valid'), { status: 401 }));
    await expect(
      analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
        generateClient: { models: { generateContent: authFail } },
        maxRetries: 2,
        sleepFn: async () => {},
      })
    ).rejects.toMatchObject({ code: 'INVALID_API_KEY', statusCode: 503 });
    expect(authFail).toHaveBeenCalledTimes(1);

    const quotaFail = vi
      .fn()
      .mockRejectedValue(new Error('429 RESOURCE_EXHAUSTED limit: 0 GenerateRequestsPerDay'));
    await expect(
      analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
        generateClient: { models: { generateContent: quotaFail } },
        maxRetries: 2,
        sleepFn: async () => {},
      })
    ).rejects.toMatchObject({ code: 'QUOTA_EXHAUSTED', statusCode: 429 });
    expect(quotaFail).toHaveBeenCalledTimes(1);
  });

  it('handles timeouts, malformed JSON, and invalid bounding boxes with 503/502', async () => {
    const slowClient: GenerateContentClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
        generateClient: slowClient,
        maxRetries: 0,
        timeoutMs: 15,
      })
    ).rejects.toMatchObject({ code: 'TIMEOUT', statusCode: 503 });

    const badJsonClient: GenerateContentClientLike = {
      models: {
        generateContent: async () => ({ text: 'not valid json {' }),
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
        generateClient: badJsonClient,
        maxRetries: 0,
      })
    ).rejects.toBeInstanceOf(GeminiScanError);

    const badBoxClient: GenerateContentClientLike = {
      models: {
        generateContent: async () => ({
          text: '{"items":[{"id":"1","label":"Bad","box_2d":[900,900,100,100],"materials":["plastic"],"materialKey":"pet_plastic","aiCategory":"recyclable","condition":"clean","confidence":0.9,"explanation":"x","uncertain":false,"contaminationFlags":[],"hazards":[],"estimatedWeightKg":0.1}]}',
        }),
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AQID', 'image/jpeg', {
        generateClient: badBoxClient,
        maxRetries: 0,
      })
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE', statusCode: 502 });
  });

  it('routes low-confidence and manual-fallback items to manual_review_needed', () => {
    const decision = evaluateWasteRules(
      {
        id: 'manual-1',
        label: 'Unclassified Item',
        box_2d: [50, 50, 950, 950],
        materials: ['unknown'],
        materialKey: 'unknown',
        aiCategory: 'uncertain',
        condition: 'clean',
        confidence: 0,
        explanation: 'AI unavailable',
        uncertain: true,
        contaminationFlags: [],
        hazards: [],
        estimatedWeightKg: 0.25,
      },
      TEST_ORG,
      TEST_RULES
    );

    expect(decision.decisionStatus).toBe('manual_review_needed');
    expect(decision.requiresHumanReview).toBe(true);
    expect(decision.finalCategory).toBe('uncertain');
  });

  it('rejects oversized (>5 MB) and unsupported MIME uploads', () => {
    expect(() =>
      validateScanImageBytes(new Uint8Array(MAX_SCAN_IMAGE_BYTES + 1), 'image/jpeg')
    ).toThrow(ImageValidationError);

    expect(() =>
      validateScanImageBytes(new TextEncoder().encode('hello world 1234'), 'image/gif')
    ).toThrow(ImageValidationError);
  });
});
