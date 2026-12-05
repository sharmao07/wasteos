import { GoogleGenAI, Type } from '@google/genai';
import type { DetectedWasteItem } from './types';

const VISION_MODEL = 'gemini-4-hydrogen';

export async function analyzeWasteImageWithGemini(
  base64Data: string,
  mimeType: string
): Promise<{ items: DetectedWasteItem[]; latencyMs: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const client = new GoogleGenAI({ apiKey });
  const startedAt = Date.now();

  const response = await client.models.generateContent({
    model: VISION_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType,
            },
          },
          {
            text: [
              'Identify every visible waste or recoverable item in this photograph.',
              'Return bounding boxes normalized to [ymin, xmin, ymax, xmax] in 0..1000.',
              'Do NOT guess high confidence when blurry, occluded, or ambiguous.',
              'Flag visible contamination (grease_residue, food_residue, liquid_remaining) and hazards (lithium_ion_battery, electronics, sharp_glass).',
            ].join(' '),
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                box_2d: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                },
                materials: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                materialKey: {
                  type: Type.STRING,
                  description: 'One of: pet_plastic, pla_bioplastic, lithium_electronics, aluminum_can, cardboard_paper, glass, organic_food, unknown',
                },
                condition: {
                  type: Type.STRING,
                  description: 'One of: working, repairable, broken, contaminated, clean',
                },
                confidence: { type: Type.NUMBER },
                contaminationFlags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                hazards: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                estimatedWeightKg: { type: Type.NUMBER },
              },
              required: [
                'label',
                'box_2d',
                'materials',
                'materialKey',
                'condition',
                'confidence',
                'contaminationFlags',
                'hazards',
                'estimatedWeightKg',
              ],
            },
          },
        },
        required: ['items'],
      },
    },
  });

  const parsed = JSON.parse(response.text ?? '{"items": []}') as { items: DetectedWasteItem[] };
  return {
    items: (parsed.items ?? []).map((item, idx) => ({
      ...item,
      id: item.id || `det-${idx + 1}`,
    })),
    latencyMs: Date.now() - startedAt,
  };
}
