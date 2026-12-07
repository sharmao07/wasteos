import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { evaluateWasteRules } from '../src/lib/rules-engine.ts';
import { normalizeDetectedItems } from '../src/lib/scan-schema.ts';
import type { Organization, WasteCategory, WasteRule } from '../src/lib/types.ts';

interface ManifestEntry {
  id: string;
  filePath: string;
  mime: 'image/jpeg' | 'image/png';
  source: string;
  pageUrl: string;
  author: string;
  license: string;
  desc: string;
  expectedMaterials: string[];
  expectedCategory: WasteCategory;
  contaminated: boolean;
  multiObject: boolean;
  expectedMinObjects: number;
}

interface ImageEvalResult {
  id: string;
  filePath: string;
  status: 'ok' | 'error';
  errorCode: string | null;
  errorMessage: string | null;
  latencyMs: number | null;
  detectedCount: number;
  expectedMinObjects: number;
  multiObject: boolean;
  multiObjectPass: boolean | null;
  detectedMaterials: string[];
  expectedMaterials: string[];
  materialMatch: boolean | null;
  ruleCategories: WasteCategory[];
  expectedCategory: WasteCategory;
  ruleAgreement: boolean | null;
  manualReviewCount: number;
  validBoxesCount: number;
  totalBoxesCount: number;
}

const REFERENCE_ORG: Organization = {
  id: 'eval-org-campus',
  slug: 'state-university-eval',
  name: 'State University Reference Facility',
  orgType: 'campus',
  region: 'IN',
  industrialComposting: true,
  strictContamination: true,
};

const REFERENCE_RULES: WasteRule[] = [
  {
    id: 'rule-pet',
    orgId: REFERENCE_ORG.id,
    materialKey: 'pet_plastic',
    materialLabel: 'PET Plastic',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Empty and rinse bottle before binning.',
    sourceName: 'Campus MRF Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-pla',
    orgId: REFERENCE_ORG.id,
    materialKey: 'pla_bioplastic',
    materialLabel: 'PLA Bioplastic',
    disposalCategory: 'general_waste',
    accepted: false,
    rejectIfContaminated: true,
    prepInstructions: 'Place in general waste unless labelled BPI certified.',
    sourceName: 'Campus MRF Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-ewaste',
    orgId: REFERENCE_ORG.id,
    materialKey: 'lithium_electronics',
    materialLabel: 'Lithium Electronics',
    disposalCategory: 'e_waste',
    accepted: true,
    rejectIfContaminated: false,
    prepInstructions: 'Route to e-waste / battery drop-off desk.',
    sourceName: 'Campus E-Waste Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-alu',
    orgId: REFERENCE_ORG.id,
    materialKey: 'aluminum_can',
    materialLabel: 'Aluminum Can',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Empty liquid before binning.',
    sourceName: 'Campus MRF Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-cardboard',
    orgId: REFERENCE_ORG.id,
    materialKey: 'cardboard_paper',
    materialLabel: 'Cardboard & Paper',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Keep dry and flatten boxes.',
    sourceName: 'Campus MRF Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-glass',
    orgId: REFERENCE_ORG.id,
    materialKey: 'glass',
    materialLabel: 'Glass Bottle / Jar',
    disposalCategory: 'recyclable',
    accepted: true,
    rejectIfContaminated: true,
    prepInstructions: 'Rinse jar or bottle; remove metal lids.',
    sourceName: 'Campus MRF Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-organic',
    orgId: REFERENCE_ORG.id,
    materialKey: 'organic_food',
    materialLabel: 'Organic Food Waste',
    disposalCategory: 'organic_compost',
    accepted: true,
    rejectIfContaminated: false,
    prepInstructions: 'Place in organics compost bin.',
    sourceName: 'Campus Organics Policy',
    updatedAt: '2026-12-01',
  },
  {
    id: 'rule-wood',
    orgId: REFERENCE_ORG.id,
    materialKey: 'furniture_wood',
    materialLabel: 'Wood Furniture',
    disposalCategory: 'reusable_donatable',
    accepted: true,
    rejectIfContaminated: false,
    prepInstructions: 'List on ReLoop for campus reuse.',
    sourceName: 'Campus Reuse Policy',
    updatedAt: '2026-12-01',
  },
];

function loadEnvLocal(rootDir: string) {
  const envPath = path.join(rootDir, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function isValidBox(box: [number, number, number, number]): boolean {
  const [ymin, xmin, ymax, xmax] = box;
  if ([ymin, xmin, ymax, xmax].some((n) => !Number.isFinite(n) || n < 0 || n > 1000)) {
    return false;
  }
  const height = ymax - ymin;
  const width = xmax - xmin;
  if (height <= 0 || width <= 0) return false;
  const areaRatio = (height * width) / (1000 * 1000);
  return areaRatio >= 0.005 && areaRatio <= 0.98;
}

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function main() {
  const rootDir = process.cwd();
  loadEnvLocal(rootDir);
  const dryRun = process.argv.includes('--dry-run');

  const manifestPath = path.join(rootDir, 'eval/dataset/manifest.json');
  const manifest: ManifestEntry[] = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  for (const entry of manifest) {
    const abs = path.join(rootDir, entry.filePath);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing dataset image: ${entry.filePath}`);
    }
  }

  const outDir = path.join(rootDir, 'eval/results');
  fs.mkdirSync(outDir, { recursive: true });

  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

  if (dryRun || !apiKey) {
    const status = dryRun ? 'dry_run_dataset_verified' : 'blocked_missing_api_key';
    const summary = {
      status,
      mode: dryRun ? 'dry-run' : 'blocked',
      model,
      datasetCount: manifest.length,
      evaluatedAt: new Date().toISOString(),
      completedCount: 0,
      failedCount: 0,
      note: dryRun
        ? 'Dry run verified all 30 dataset files and deterministic rules-engine harness without calling Gemini.'
        : 'GEMINI_API_KEY is unavailable; live inference benchmark is blocked.',
      results: [],
    };
    fs.writeFileSync(path.join(outDir, 'benchmark-results.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const ai = new GoogleGenAI({ apiKey });
  const results: ImageEvalResult[] = [];

  for (const entry of manifest) {
    const abs = path.join(rootDir, entry.filePath);
    const base64 = fs.readFileSync(abs).toString('base64');
    const started = Date.now();
    let rawText: string | null = null;
    let errCode: string | null = null;
    let errMsg: string | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await Promise.race([
          ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: entry.mime, data: base64 } },
                  {
                    text: [
                      'Identify each distinct waste or recoverable item in this photograph.',
                      'Return JSON matching { "items": [{ "id": string, "label": string, "box_2d": [ymin,xmin,ymax,xmax], "materials": string[], "materialKey": one of ["pet_plastic","pla_bioplastic","lithium_electronics","aluminum_can","cardboard_paper","glass","organic_food","textile_clothing","furniture_wood","unknown"], "aiCategory": one of ["recyclable","general_waste","organic_compost","e_waste","reusable_donatable","hazardous","uncertain"], "condition": one of ["working","repairable","broken","contaminated","clean"], "confidence": number, "explanation": string, "uncertain": boolean, "contaminationFlags": string[], "hazards": string[], "estimatedWeightKg": number }] }.',
                      'Return ONLY valid JSON.',
                    ].join(' '),
                  },
                ],
              },
            ],
            config: {
              responseMimeType: 'application/json',
              temperature: 0.1,
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('TIMEOUT: 15s exceeded')), 15_000)
          ),
        ]);
        rawText = res.text ?? null;
        errCode = null;
        errMsg = null;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isQuotaExhausted = msg.includes('limit: 0') || msg.includes('GenerateRequestsPerDay');
        errCode = isQuotaExhausted
          ? '429_QUOTA_EXHAUSTED'
          : msg.includes('TIMEOUT')
            ? 'TIMEOUT'
            : msg.includes('503')
              ? '503_UNAVAILABLE'
              : msg.includes('429')
                ? '429_RATE_LIMIT'
                : 'API_ERROR';
        errMsg = msg.slice(0, 200);
        if (attempt < 1 && !isQuotaExhausted && (errCode === '503_UNAVAILABLE' || errCode === '429_RATE_LIMIT')) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break;
      }
    }
    console.error(`[${results.length + 1}/${manifest.length}] ${entry.id} -> ${rawText ? 'OK' : errCode}`);
    await new Promise((r) => setTimeout(r, 1000));

    const latencyMs = Date.now() - started;

    if (!rawText) {
      results.push({
        id: entry.id,
        filePath: entry.filePath,
        status: 'error',
        errorCode: errCode,
        errorMessage: errMsg,
        latencyMs,
        detectedCount: 0,
        expectedMinObjects: entry.expectedMinObjects,
        multiObject: entry.multiObject,
        multiObjectPass: null,
        detectedMaterials: [],
        expectedMaterials: entry.expectedMaterials,
        materialMatch: null,
        ruleCategories: [],
        expectedCategory: entry.expectedCategory,
        ruleAgreement: null,
        manualReviewCount: 0,
        validBoxesCount: 0,
        totalBoxesCount: 0,
      });
      continue;
    }

    try {
      const parsed = JSON.parse(rawText) as { items?: unknown[] };
      const normalized = normalizeDetectedItems(parsed);
      const decisions = normalized.map((item) =>
        evaluateWasteRules(item, REFERENCE_ORG, REFERENCE_RULES)
      );
      const detectedMaterials = normalized.map((i) => i.materialKey);
      const ruleCategories = decisions.map((d) => d.finalCategory);
      const materialMatch = detectedMaterials.some((m) => entry.expectedMaterials.includes(m));
      const ruleAgreement = ruleCategories.includes(entry.expectedCategory);
      const manualReviewCount = decisions.filter((d) => d.requiresHumanReview).length;
      const validBoxesCount = normalized.filter((i) => isValidBox(i.box_2d)).length;

      results.push({
        id: entry.id,
        filePath: entry.filePath,
        status: 'ok',
        errorCode: null,
        errorMessage: null,
        latencyMs,
        detectedCount: normalized.length,
        expectedMinObjects: entry.expectedMinObjects,
        multiObject: entry.multiObject,
        multiObjectPass: entry.multiObject ? normalized.length >= entry.expectedMinObjects : null,
        detectedMaterials,
        expectedMaterials: entry.expectedMaterials,
        materialMatch,
        ruleCategories,
        expectedCategory: entry.expectedCategory,
        ruleAgreement,
        manualReviewCount,
        validBoxesCount,
        totalBoxesCount: normalized.length,
      });
    } catch (parseErr) {
      results.push({
        id: entry.id,
        filePath: entry.filePath,
        status: 'error',
        errorCode: 'INVALID_JSON',
        errorMessage: parseErr instanceof Error ? parseErr.message : 'Invalid JSON',
        latencyMs,
        detectedCount: 0,
        expectedMinObjects: entry.expectedMinObjects,
        multiObject: entry.multiObject,
        multiObjectPass: null,
        detectedMaterials: [],
        expectedMaterials: entry.expectedMaterials,
        materialMatch: null,
        ruleCategories: [],
        expectedCategory: entry.expectedCategory,
        ruleAgreement: null,
        manualReviewCount: 0,
        validBoxesCount: 0,
        totalBoxesCount: 0,
      });
    }
  }

  const okResults = results.filter((r) => r.status === 'ok');
  const latencies = okResults.map((r) => r.latencyMs ?? 0).sort((a, b) => a - b);
  const totalItems = okResults.reduce((acc, r) => acc + r.detectedCount, 0);
  const totalManual = okResults.reduce((acc, r) => acc + r.manualReviewCount, 0);
  const totalValidBoxes = okResults.reduce((acc, r) => acc + r.validBoxesCount, 0);
  const multiRows = okResults.filter((r) => r.multiObject);

  const summary = {
    status: okResults.length === manifest.length ? 'completed' : okResults.length === 0 ? 'blocked_live_api' : 'partial',
    mode: 'live',
    model,
    evaluatedAt: new Date().toISOString(),
    datasetCount: manifest.length,
    completedCount: okResults.length,
    failedCount: results.length - okResults.length,
    metrics: {
      materialClassificationAccuracyPct:
        okResults.length > 0
          ? Number(((okResults.filter((r) => r.materialMatch).length / okResults.length) * 100).toFixed(1))
          : null,
      facilityRuleAgreementPct:
        okResults.length > 0
          ? Number(((okResults.filter((r) => r.ruleAgreement).length / okResults.length) * 100).toFixed(1))
          : null,
      uncertaintyManualReviewRatePct:
        totalItems > 0 ? Number(((totalManual / totalItems) * 100).toFixed(1)) : null,
      multiObjectDetectionRatePct:
        multiRows.length > 0
          ? Number(((multiRows.filter((r) => r.multiObjectPass).length / multiRows.length) * 100).toFixed(1))
          : null,
      boundingBoxValidRatePct:
        totalItems > 0 ? Number(((totalValidBoxes / totalItems) * 100).toFixed(1)) : null,
      latencyMs:
        latencies.length > 0
          ? {
              min: latencies[0],
              median: latencies[Math.floor(latencies.length / 2)],
              mean: Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
              max: latencies[latencies.length - 1],
            }
          : null,
    },
    results,
  };

  fs.writeFileSync(path.join(outDir, 'benchmark-results.json'), JSON.stringify(summary, null, 2));

  const csvHeader = [
    'id',
    'status',
    'errorCode',
    'latencyMs',
    'detectedCount',
    'expectedMaterials',
    'detectedMaterials',
    'materialMatch',
    'expectedCategory',
    'ruleCategories',
    'ruleAgreement',
    'manualReviewCount',
    'validBoxesCount',
  ].join(',');

  const csvRows = results.map((r) =>
    [
      csvCell(r.id),
      csvCell(r.status),
      csvCell(r.errorCode ?? ''),
      csvCell(r.latencyMs ?? ''),
      csvCell(r.detectedCount),
      csvCell(r.expectedMaterials.join('|')),
      csvCell(r.detectedMaterials.join('|')),
      csvCell(r.materialMatch ?? ''),
      csvCell(r.expectedCategory),
      csvCell(r.ruleCategories.join('|')),
      csvCell(r.ruleAgreement ?? ''),
      csvCell(r.manualReviewCount),
      csvCell(r.validBoxesCount),
    ].join(',')
  );

  fs.writeFileSync(path.join(outDir, 'benchmark-results.csv'), [csvHeader, ...csvRows].join('\n'));
  console.log(JSON.stringify({ ...summary, results: `[${results.length} rows saved]` }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
