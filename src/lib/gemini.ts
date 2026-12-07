import { GoogleGenAI } from '@google/genai';
import { getGeminiServerConfig } from './env';
import type { SupportedImageMimeType } from './image-validation';
import { normalizeDetectedItems } from './scan-schema';
import type { DetectedWasteItem } from './types';

export type GeminiErrorCode =
  | 'MISSING_API_KEY'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE';

export class GeminiScanError extends Error {
  readonly code: GeminiErrorCode;
  readonly statusCode: 429 | 502 | 503;

  constructor(code: GeminiErrorCode, message: string, statusCode: 429 | 502 | 503) {
    super(message);
    this.name = 'GeminiScanError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export const GEMINI_DETECTION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      description: 'Distinct waste or recoverable items visibly present in the photograph.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: {
            type: 'string',
            description: 'Short descriptive name of the visible object.',
          },
          box_2d: {
            type: 'array',
            items: { type: 'number' },
            minItems: 4,
            maxItems: 4,
            description: 'Normalized [ymin, xmin, ymax, xmax] bounding box coordinates in 0..1000.',
          },
          materials: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
          },
          materialKey: {
            type: 'string',
            enum: [
              'pet_plastic',
              'pla_bioplastic',
              'lithium_electronics',
              'aluminum_can',
              'cardboard_paper',
              'glass',
              'organic_food',
              'textile_clothing',
              'furniture_wood',
              'unknown',
            ],
          },
          aiCategory: {
            type: 'string',
            enum: [
              'recyclable',
              'general_waste',
              'organic_compost',
              'e_waste',
              'reusable_donatable',
              'hazardous',
              'uncertain',
            ],
          },
          condition: {
            type: 'string',
            enum: ['working', 'repairable', 'broken', 'contaminated', 'clean'],
          },
          confidence: {
            type: 'number',
            description: 'Estimated visual identification confidence between 0 and 1.',
          },
          explanation: {
            type: 'string',
            description: 'Brief factual reason for the material identification and uncertainty.',
          },
          uncertain: {
            type: 'boolean',
            description: 'True when object material or condition is ambiguous or occluded.',
          },
          contaminationFlags: {
            type: 'array',
            items: { type: 'string' },
          },
          hazards: {
            type: 'array',
            items: { type: 'string' },
          },
          estimatedWeightKg: {
            type: 'number',
          },
        },
        required: [
          'label',
          'box_2d',
          'materials',
          'materialKey',
          'aiCategory',
          'condition',
          'confidence',
          'explanation',
          'uncertain',
          'contaminationFlags',
          'hazards',
          'estimatedWeightKg',
        ],
      },
    },
  },
  required: ['items'],
};

const SYSTEM_PROMPT = [
  'You are the visual material-recognition stage of WasteOS.',
  'Detect ONLY physical waste or recoverable objects clearly visible in the photograph.',
  'Never invent objects that are not visible, and never decide facility acceptance rules.',
  'If no identifiable waste or recoverable objects are visible, return { "items": [] }.',
  'Return bounding boxes normalized to [ymin, xmin, ymax, xmax] in integer coordinates from 0 to 1000.',
  'Set uncertain=true, materialKey="unknown", aiCategory="uncertain", and confidence < 0.70 when blurry, occluded, or ambiguous.',
  'Report visible contamination (e.g., grease_residue, food_residue, liquid_remaining) and hazards (e.g., lithium_ion_battery, sharp_glass).',
].join(' ');

export interface InteractionClientLike {
  interactions: {
    create: (
      body: {
        model: string;
        store?: boolean;
        system_instruction?: string;
        input: Array<
          | { type: 'image'; data: string; mime_type: SupportedImageMimeType }
          | { type: 'text'; text: string }
        >;
        response_format: {
          type: 'text';
          mime_type: 'application/json';
          schema: Record<string, unknown>;
        };
        generation_config?: {
          max_output_tokens?: number;
        };
      },
      options?: {
        timeout_ms?: number;
        retries?: { strategy: 'attempt-count-backoff'; maxRetries: number; retryConnectionErrors?: boolean };
      }
    ) => Promise<{
      output_text?: string;
      status?: string;
      steps?: Array<{
        type?: string;
        content?: Array<{ type?: string; text?: string }>;
      }>;
    }>;
  };
}

function extractTextFromInteraction(interaction: {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}): string | null {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }

  const steps = interaction.steps ?? [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      const text = step.content
        .filter((part) => part.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text)
        .join('');
      if (text.trim()) return text;
    }
  }

  return null;
}

function mapProviderError(err: unknown): GeminiScanError {
  if (err instanceof GeminiScanError) return err;

  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Gemini request failed';
  const lower = rawMsg.toLowerCase();

  if (status === 429 || lower.includes('rate limit') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new GeminiScanError(
      'RATE_LIMITED',
      'Gemini AI rate limit reached. Please wait a moment and try again.',
      429
    );
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return new GeminiScanError(
      'TIMEOUT',
      'Gemini vision analysis timed out. Please retry with a smaller or clearer image.',
      503
    );
  }

  return new GeminiScanError(
    'SERVICE_UNAVAILABLE',
    'Gemini vision service is temporarily unavailable. No scan record was saved.',
    503
  );
}

export async function analyzeWasteImageWithGemini(
  base64Data: string,
  mimeType: SupportedImageMimeType,
  deps?: { client?: InteractionClientLike; model?: string; maxObjects?: number }
): Promise<{ items: DetectedWasteItem[]; model: string; latencyMs: number }> {
  const cfg = getGeminiServerConfig();
  const model = deps?.model ?? cfg.model;
  const maxObjects = deps?.maxObjects ?? cfg.maxObjects;

  if (!deps?.client && !cfg.apiKey) {
    throw new GeminiScanError(
      'MISSING_API_KEY',
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in .env.local to run live AI scans.',
      503
    );
  }

  const client: InteractionClientLike =
    deps?.client ?? (new GoogleGenAI({ apiKey: cfg.apiKey }) as unknown as InteractionClientLike);

  const startedAt = Date.now();

  let interaction: Awaited<ReturnType<InteractionClientLike['interactions']['create']>>;
  try {
    interaction = await client.interactions.create(
      {
        model,
        store: false,
        system_instruction: SYSTEM_PROMPT,
        input: [
          {
            type: 'image',
            data: base64Data,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: `Identify up to ${maxObjects} distinct visible waste or recoverable objects in this photograph and return structured JSON.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: GEMINI_DETECTION_RESPONSE_SCHEMA,
        },
        generation_config: {
          max_output_tokens: 2048,
        },
      },
      {
        timeout_ms: 25_000,
        retries: {
          strategy: 'attempt-count-backoff',
          maxRetries: 1,
          retryConnectionErrors: false,
        },
      }
    );
  } catch (err) {
    throw mapProviderError(err);
  }

  if (interaction.status === 'failed' || interaction.status === 'cancelled') {
    throw new GeminiScanError(
      'SERVICE_UNAVAILABLE',
      'Gemini could not complete image analysis. Please retry.',
      503
    );
  }

  const rawText = extractTextFromInteraction(interaction);
  if (!rawText) {
    throw new GeminiScanError(
      'INVALID_RESPONSE',
      'Gemini returned an empty response. No scan record was saved.',
      502
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new GeminiScanError(
      'INVALID_RESPONSE',
      'Gemini returned malformed JSON. No scan record was saved.',
      502
    );
  }

  try {
    const items = normalizeDetectedItems(parsedJson, maxObjects);
    return {
      items,
      model,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    throw new GeminiScanError(
      'INVALID_RESPONSE',
      err instanceof Error ? err.message : 'Invalid detection schema returned by Gemini.',
      502
    );
  }
}
