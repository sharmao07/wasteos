import { GoogleGenAI } from '@google/genai';
import { getGeminiServerConfig } from './env';
import type { SupportedImageMimeType } from './image-validation';
import { normalizeDetectedItems } from './scan-schema';
import type { DetectedWasteItem } from './types';

export type GeminiErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'QUOTA_EXHAUSTED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE';

export class GeminiScanError extends Error {
  readonly code: GeminiErrorCode;
  readonly statusCode: 429 | 502 | 503;
  readonly retryable: boolean;

  constructor(
    code: GeminiErrorCode,
    message: string,
    statusCode: 429 | 502 | 503,
    retryable = false
  ) {
    super(message);
    this.name = 'GeminiScanError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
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

export interface GenerateContentClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: Array<{
        role: 'user';
        parts: Array<
          | { inlineData: { mimeType: SupportedImageMimeType; data: string } }
          | { text: string }
        >;
      }>;
      config?: {
        systemInstruction?: string;
        responseMimeType?: string;
        responseSchema?: Record<string, unknown>;
        temperature?: number;
        maxOutputTokens?: number;
      };
    }) => Promise<{ text?: string }>;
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

export function stripMarkdownJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function extractRetryDelayMs(rawMsg: string): number | null {
  const match = rawMsg.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i) ?? rawMsg.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (!match) return null;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(seconds * 1000, 6000);
}

export function mapProviderError(err: unknown): GeminiScanError {
  if (err instanceof GeminiScanError) return err;

  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Gemini request failed';
  const lower = rawMsg.toLowerCase();

  if (status === 401 || status === 403 || lower.includes('api key not valid') || lower.includes('permission_denied')) {
    return new GeminiScanError(
      'INVALID_API_KEY',
      'Gemini server credentials were rejected. Contact an administrator to verify GEMINI_API_KEY.',
      503,
      false
    );
  }

  if (
    lower.includes('limit: 0') ||
    lower.includes('generaterequestsperday') ||
    lower.includes('billing details')
  ) {
    return new GeminiScanError(
      'QUOTA_EXHAUSTED',
      'Gemini daily API quota is exhausted. Retry later or switch to a billed key; you can still log items manually.',
      429,
      false
    );
  }

  if (status === 429 || lower.includes('rate limit') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new GeminiScanError(
      'RATE_LIMITED',
      'Gemini AI rate limit reached. Wait a few seconds and retry, or log the item manually.',
      429,
      true
    );
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return new GeminiScanError(
      'TIMEOUT',
      'Gemini vision analysis timed out. Retry with a clearer or smaller photo.',
      503,
      true
    );
  }

  if (status === 400 || status === 404 || lower.includes('not found') || lower.includes('no longer available')) {
    return new GeminiScanError(
      'SERVICE_UNAVAILABLE',
      'Configured Gemini vision model is unavailable or rejected the request.',
      503,
      false
    );
  }

  return new GeminiScanError(
    'SERVICE_UNAVAILABLE',
    'Gemini vision service is temporarily unavailable (upstream 503). Retry shortly or log the item manually.',
    503,
    true
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function analyzeWasteImageWithGemini(
  base64Data: string,
  mimeType: SupportedImageMimeType,
  deps?: {
    client?: InteractionClientLike;
    generateClient?: GenerateContentClientLike;
    model?: string;
    maxObjects?: number;
    maxRetries?: number;
    timeoutMs?: number;
    sleepFn?: (ms: number) => Promise<void>;
  }
): Promise<{ items: DetectedWasteItem[]; model: string; latencyMs: number }> {
  const cfg = getGeminiServerConfig();
  const model = deps?.model ?? cfg.model;
  const maxObjects = deps?.maxObjects ?? cfg.maxObjects;
  const maxRetries = deps?.maxRetries ?? 2;
  const timeoutMs = deps?.timeoutMs ?? 20_000;
  const sleep = deps?.sleepFn ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));

  if (!deps?.client && !deps?.generateClient && !cfg.apiKey) {
    throw new GeminiScanError(
      'MISSING_API_KEY',
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in .env.local to run live AI scans.',
      503,
      false
    );
  }

  const startedAt = Date.now();

  // Backward-compatible path for mocked InteractionClientLike unit tests
  if (deps?.client) {
    let interaction: Awaited<ReturnType<InteractionClientLike['interactions']['create']>>;
    try {
      interaction = await deps.client.interactions.create(
        {
          model,
          store: false,
          system_instruction: SYSTEM_PROMPT,
          input: [
            { type: 'image', data: base64Data, mime_type: mimeType },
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
          generation_config: { max_output_tokens: 2048 },
        },
        {
          timeout_ms: timeoutMs,
          retries: { strategy: 'attempt-count-backoff', maxRetries: 1, retryConnectionErrors: false },
        }
      );
    } catch (err) {
      throw mapProviderError(err);
    }

    if (interaction.status === 'failed' || interaction.status === 'cancelled') {
      throw new GeminiScanError(
        'SERVICE_UNAVAILABLE',
        'Gemini could not complete image analysis. Please retry.',
        503,
        true
      );
    }

    const rawText = extractTextFromInteraction(interaction);
    if (!rawText) {
      throw new GeminiScanError('INVALID_RESPONSE', 'Gemini returned an empty response. No scan record was saved.', 502);
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripMarkdownJsonFence(rawText));
    } catch {
      throw new GeminiScanError('INVALID_RESPONSE', 'Gemini returned malformed JSON. No scan record was saved.', 502);
    }

    try {
      const items = normalizeDetectedItems(parsedJson, maxObjects);
      return { items, model, latencyMs: Date.now() - startedAt };
    } catch (err) {
      throw new GeminiScanError(
        'INVALID_RESPONSE',
        err instanceof Error ? err.message : 'Invalid detection schema returned by Gemini.',
        502
      );
    }
  }

  // Standard SDK path: ai.models.generateContent with bounded exponential backoff
  const genClient: GenerateContentClientLike =
    deps?.generateClient ?? (new GoogleGenAI({ apiKey: cfg.apiKey }) as unknown as GenerateContentClientLike);

  let rawText: string | null = null;
  let lastError: GeminiScanError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await withTimeout(
        genClient.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                {
                  text: `Identify up to ${maxObjects} distinct visible waste or recoverable objects in this photograph and return structured JSON.`,
                },
              ],
            },
          ],
          config: {
            systemInstruction: SYSTEM_PROMPT,
            responseMimeType: 'application/json',
            responseSchema: GEMINI_DETECTION_RESPONSE_SCHEMA,
            temperature: 0.1,
            maxOutputTokens: 2048,
          },
        }),
        timeoutMs
      );
      rawText = response.text ?? null;
      lastError = null;
      break;
    } catch (err) {
      const mapped = mapProviderError(err);
      lastError = mapped;
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (!mapped.retryable || attempt >= maxRetries) {
        break;
      }
      const hintedMs = extractRetryDelayMs(rawMsg);
      const backoffMs = hintedMs ?? Math.min(1000 * Math.pow(2, attempt), 4000);
      await sleep(backoffMs);
    }
  }

  if (lastError) {
    throw lastError;
  }

  if (!rawText || !rawText.trim()) {
    throw new GeminiScanError(
      'INVALID_RESPONSE',
      'Gemini returned an empty response. No scan record was saved.',
      502
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripMarkdownJsonFence(rawText));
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
