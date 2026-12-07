import { z } from 'zod';
import type { DetectedWasteItem, WasteCategory } from './types';

export const WASTE_CATEGORIES = [
  'recyclable',
  'general_waste',
  'organic_compost',
  'e_waste',
  'reusable_donatable',
  'hazardous',
  'uncertain',
] as const;

export const MATERIAL_KEYS = [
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
] as const;

export const ITEM_CONDITIONS = [
  'working',
  'repairable',
  'broken',
  'contaminated',
  'clean',
] as const;

export const RawGeminiDetectionSchema = z.object({
  id: z.coerce.string().min(1).max(64).optional(),
  label: z.string().min(1).max(120),
  box_2d: z.array(z.number()).length(4),
  materials: z.array(z.string().min(1).max(60)).min(1).max(8),
  materialKey: z.enum(MATERIAL_KEYS).catch('unknown'),
  aiCategory: z.enum(WASTE_CATEGORIES).catch('uncertain'),
  condition: z.enum(ITEM_CONDITIONS).catch('clean'),
  confidence: z.number().finite(),
  explanation: z.string().min(1).max(320),
  uncertain: z.boolean().optional(),
  contaminationFlags: z.array(z.string().min(1).max(60)).max(8).default([]),
  hazards: z.array(z.string().min(1).max(60)).max(8).default([]),
  estimatedWeightKg: z.number().finite().min(0).max(500).default(0.1),
});

export const RawGeminiResponseSchema = z.object({
  items: z.array(RawGeminiDetectionSchema),
});

export const ClientDetectedItemSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  box_2d: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  materials: z.array(z.string().min(1).max(60)).min(1).max(8),
  materialKey: z.string().min(1).max(60),
  aiCategory: z.enum(WASTE_CATEGORIES).optional(),
  condition: z.enum(ITEM_CONDITIONS),
  confidence: z.number().min(0).max(1),
  explanation: z.string().max(320).optional(),
  uncertain: z.boolean().optional(),
  contaminationFlags: z.array(z.string().max(60)).max(8),
  hazards: z.array(z.string().max(60)).max(8),
  estimatedWeightKg: z.number().min(0).max(500),
});

/**
 * Validates and clamps normalized [ymin, xmin, ymax, xmax] bounding boxes on 0..1000.
 * Rejects inverted boxes, degenerate zero-area boxes, NaN/Infinity, or far-out-of-bounds coordinates.
 */
export function validateAndClampBox(
  rawBox: readonly number[]
): [number, number, number, number] {
  if (!Array.isArray(rawBox) || rawBox.length !== 4) {
    throw new Error('Bounding box must have exactly 4 numeric coordinates [ymin, xmin, ymax, xmax].');
  }

  for (const val of rawBox) {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new Error('Bounding box coordinates must be finite numbers.');
    }
    if (val < -25 || val > 1025) {
      throw new Error('Bounding box coordinates fall outside normalized [0, 1000] bounds.');
    }
  }

  const clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, v)));
  const ymin = clamp(rawBox[0]);
  const xmin = clamp(rawBox[1]);
  const ymax = clamp(rawBox[2]);
  const xmax = clamp(rawBox[3]);

  if (ymin >= ymax || xmin >= xmax) {
    throw new Error('Bounding box coordinates are inverted or zero-area.');
  }

  if (ymax - ymin < 5 || xmax - xmin < 5) {
    throw new Error('Bounding box is too small to represent a visible object.');
  }

  return [ymin, xmin, ymax, xmax];
}

export interface OverlayRect {
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
}

export function boxToPercentageRect(box: readonly [number, number, number, number]): OverlayRect {
  const [ymin, xmin, ymax, xmax] = validateAndClampBox(box);
  return {
    topPct: Number(((ymin / 1000) * 100).toFixed(2)),
    leftPct: Number(((xmin / 1000) * 100).toFixed(2)),
    widthPct: Number((((xmax - xmin) / 1000) * 100).toFixed(2)),
    heightPct: Number((((ymax - ymin) / 1000) * 100).toFixed(2)),
  };
}

export function normalizeDetectedItems(
  rawPayload: unknown,
  maxObjects = 8
): DetectedWasteItem[] {
  const parsed = RawGeminiResponseSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new Error(
      `Malformed detection payload: ${parsed.error.issues[0]?.message ?? 'schema mismatch'}`
    );
  }

  const bounded = parsed.data.items.slice(0, Math.max(1, maxObjects));
  return bounded.map((item, idx) => {
    const clampedBox = validateAndClampBox(item.box_2d);
    const clampedConfidence = Number(Math.min(1, Math.max(0, item.confidence)).toFixed(3));
    const isUnknown = item.materialKey === 'unknown' || item.aiCategory === 'uncertain';
    const uncertain = Boolean(item.uncertain || isUnknown || clampedConfidence < 0.7);
    const normalizedCategory: WasteCategory = isUnknown ? 'uncertain' : item.aiCategory;

    return {
      id: item.id || `det-${idx + 1}`,
      label: item.label.trim(),
      box_2d: clampedBox,
      materials: item.materials.map((m) => m.trim()),
      materialKey: item.materialKey,
      aiCategory: normalizedCategory,
      condition: item.condition,
      confidence: clampedConfidence,
      explanation: item.explanation.trim(),
      uncertain,
      contaminationFlags: item.contaminationFlags.map((c) => c.trim()),
      hazards: item.hazards.map((h) => h.trim()),
      estimatedWeightKg: Number(item.estimatedWeightKg.toFixed(3)),
    };
  });
}
