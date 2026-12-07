import { describe, expect, it } from 'vitest';
import {
  analyzeWasteImageWithGemini,
  GeminiScanError,
  type InteractionClientLike,
} from '@/lib/gemini';

describe('Gemini Interactions API vision client', () => {
  it('calls client.interactions.create with default/configured model and returns multi-object detections', async () => {
    let capturedModel = '';
    let capturedStore: boolean | undefined;

    const mockClient: InteractionClientLike = {
      interactions: {
        create: async (body) => {
          capturedModel = body.model;
          capturedStore = body.store;
          return {
            status: 'completed',
            output_text: JSON.stringify({
              items: [
                {
                  label: 'PLA Cold Cup',
                  box_2d: [150, 120, 700, 380],
                  materials: ['PLA bioplastic #7'],
                  materialKey: 'pla_bioplastic',
                  aiCategory: 'organic_compost',
                  condition: 'clean',
                  confidence: 0.91,
                  explanation: 'Compostable cup with green PLA band.',
                  uncertain: false,
                  contaminationFlags: [],
                  hazards: [],
                  estimatedWeightKg: 0.04,
                },
                {
                  label: 'Cardboard Sleeve',
                  box_2d: [250, 600, 680, 910],
                  materials: ['cardboard'],
                  materialKey: 'cardboard_paper',
                  aiCategory: 'recyclable',
                  condition: 'clean',
                  confidence: 0.95,
                  explanation: 'Clean brown corrugated sleeve.',
                  uncertain: false,
                  contaminationFlags: [],
                  hazards: [],
                  estimatedWeightKg: 0.05,
                },
              ],
            }),
          };
        },
      },
    };

    const res = await analyzeWasteImageWithGemini('AAAA', 'image/jpeg', {
      client: mockClient,
      model: 'gemini-4-hydrogen',
      maxObjects: 8,
    });

    expect(capturedModel).toBe('gemini-4-hydrogen');
    expect(capturedStore).toBe(false);
    expect(res.items).toHaveLength(2);
    expect(res.items[0].materialKey).toBe('pla_bioplastic');
    expect(res.items[1].materialKey).toBe('cardboard_paper');
  });

  it('handles empty detections cleanly', async () => {
    const mockClient: InteractionClientLike = {
      interactions: {
        create: async () => ({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: '{"items":[]}' }],
            },
          ],
        }),
      },
    };

    const res = await analyzeWasteImageWithGemini('AAAA', 'image/png', { client: mockClient });
    expect(res.items).toEqual([]);
  });

  it('throws INVALID_RESPONSE (502) on malformed JSON or invalid boxes', async () => {
    const badJsonClient: InteractionClientLike = {
      interactions: {
        create: async () => ({ status: 'completed', output_text: '{not valid json' }),
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AAAA', 'image/jpeg', { client: badJsonClient })
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      statusCode: 502,
    });

    const badBoxClient: InteractionClientLike = {
      interactions: {
        create: async () => ({
          status: 'completed',
          output_text: JSON.stringify({
            items: [
              {
                label: 'Broken Box',
                box_2d: [900, 100, 200, 400],
                materials: ['plastic'],
                materialKey: 'pet_plastic',
                aiCategory: 'recyclable',
                condition: 'clean',
                confidence: 0.8,
                explanation: 'Bad box.',
                uncertain: false,
                contaminationFlags: [],
                hazards: [],
                estimatedWeightKg: 0.1,
              },
            ],
          }),
        }),
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AAAA', 'image/jpeg', { client: badBoxClient })
    ).rejects.toBeInstanceOf(GeminiScanError);
  });

  it('maps rate limit, timeout, and missing API key cleanly', async () => {
    const rateClient: InteractionClientLike = {
      interactions: {
        create: async () => {
          const err = new Error('RESOURCE_EXHAUSTED: rate limit exceeded') as Error & { status: number };
          err.status = 429;
          throw err;
        },
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AAAA', 'image/jpeg', { client: rateClient })
    ).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      statusCode: 429,
    });

    const timeoutClient: InteractionClientLike = {
      interactions: {
        create: async () => {
          throw new Error('Request timed out after 25000ms');
        },
      },
    };
    await expect(
      analyzeWasteImageWithGemini('AAAA', 'image/jpeg', { client: timeoutClient })
    ).rejects.toMatchObject({
      code: 'TIMEOUT',
      statusCode: 503,
    });

    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      await expect(analyzeWasteImageWithGemini('AAAA', 'image/jpeg')).rejects.toMatchObject({
        code: 'MISSING_API_KEY',
        statusCode: 503,
      });
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
