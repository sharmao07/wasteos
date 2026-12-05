import type { DetectedWasteItem, Organization, RuleDecision, WasteCategory, WasteRule } from './types';

const CONFIDENCE_THRESHOLD = 0.7;

export function evaluateWasteRules(
  item: DetectedWasteItem,
  org: Organization,
  rules: WasteRule[],
  clarifications?: { isCleanAfterRinse?: boolean; powersOn?: boolean }
): RuleDecision {
  const matchedRule =
    rules.find((r) => r.orgId === org.id && r.materialKey === item.materialKey) ??
    rules.find((r) => r.orgId === null && r.materialKey === item.materialKey) ??
    rules.find((r) => r.orgId === org.id);

  const hasLithiumOrEwaste =
    item.hazards.includes('lithium_ion_battery') ||
    item.materialKey === 'lithium_electronics' ||
    item.materials.some((m) => ['electronics', 'battery', 'lithium'].includes(m.toLowerCase()));

  const hasContamination =
    item.contaminationFlags.length > 0 && clarifications?.isCleanAfterRinse !== true;

  if (
    item.confidence < CONFIDENCE_THRESHOLD &&
    clarifications?.isCleanAfterRinse === undefined &&
    clarifications?.powersOn === undefined
  ) {
    return {
      detected: item,
      finalCategory: 'uncertain',
      acceptedLocally: false,
      requiresHumanReview: true,
      reason: `Vision confidence is ${(item.confidence * 100).toFixed(0)}%, below the 70% threshold. Confirm item condition before routing.`,
      prepSteps: ['Inspect item visually for resin codes or internal batteries before binning.'],
      ruleCitation: {
        ruleId: matchedRule?.id ?? 'CONFIDENCE-GATE',
        facilityName: org.name,
        sourceName: matchedRule?.sourceName ?? 'WasteOS Verification Policy',
        updatedAt: matchedRule?.updatedAt ?? '2026-12-01',
      },
    };
  }

  if (hasLithiumOrEwaste) {
    const repairable =
      item.condition === 'working' ||
      item.condition === 'repairable' ||
      clarifications?.powersOn === true;

    return {
      detected: item,
      finalCategory: 'e_waste',
      acceptedLocally: true,
      requiresHumanReview: item.hazards.includes('lithium_ion_battery'),
      reason:
        'Contains electronics or lithium battery components. Prohibited from curbside recycling and landfill.',
      prepSteps: [
        'Keep intact; do not crush or puncture battery casing.',
        'Back up and wipe personal data before handover.',
        repairable
          ? 'Route via ReLoop for reuse or certified repair before material recovery.'
          : 'Schedule certified e-waste partner collection.',
      ],
      ruleCitation: {
        ruleId: matchedRule?.id ?? 'EWASTE-01',
        facilityName: org.name,
        sourceName: matchedRule?.sourceName ?? 'Universal Waste Regulation',
        updatedAt: matchedRule?.updatedAt ?? '2026-12-01',
      },
      reloopRecommendation: {
        eligible: true,
        priority: repairable ? 2 : 4,
        suggestedRoute: repairable ? 'repair' : 'recycle',
        headline: repairable
          ? 'High recovery potential — list for campus reuse or certified repair'
          : 'Route to certified e-waste recovery partner',
      },
    };
  }

  let finalCategory: WasteCategory = matchedRule?.disposalCategory ?? 'general_waste';
  let acceptedLocally = matchedRule?.accepted ?? false;
  let reason = matchedRule?.specialHandling ?? `Matched local ${org.name} disposal policy.`;
  const prepSteps: string[] = [];

  if (matchedRule?.prepInstructions) {
    prepSteps.push(matchedRule.prepInstructions);
  }

  if (hasContamination && matchedRule?.rejectIfContaminated && org.strictContamination) {
    finalCategory = 'general_waste';
    acceptedLocally = false;
    reason = `Contamination (${item.contaminationFlags.join(', ')}) disqualifies this from ${org.name} recycling unless rinsed clean.`;
    prepSteps.unshift(
      'Rinse residue for 5 seconds and dry before recycling, otherwise route to General Waste.'
    );
  } else if (item.materialKey === 'pla_bioplastic' && !org.industrialComposting) {
    finalCategory = 'general_waste';
    acceptedLocally = false;
    reason = `${org.name} lacks an industrial composting contract; PLA #7 bioplastics do not break down in curbside bins.`;
  } else if (item.materialKey === 'pla_bioplastic' && org.industrialComposting) {
    finalCategory = 'organic_compost';
    acceptedLocally = true;
    reason = `${org.name} routes PLA #7 bioplastics directly to its commercial anaerobic digester.`;
  }

  const reusable = item.condition === 'working' || item.condition === 'repairable';

  return {
    detected: item,
    finalCategory,
    acceptedLocally,
    requiresHumanReview: false,
    reason,
    prepSteps: prepSteps.length > 0 ? prepSteps : ['Follow posted bin signage at drop-off point.'],
    ruleCitation: {
      ruleId: matchedRule?.id ?? 'LOCAL-DEFAULT',
      facilityName: org.name,
      sourceName: matchedRule?.sourceName ?? 'Local Waste Authority',
      updatedAt: matchedRule?.updatedAt ?? '2026-12-01',
    },
    reloopRecommendation: reusable
      ? {
          eligible: true,
          priority: 1,
          suggestedRoute: 'reuse',
          headline: 'Reusable condition detected — list for community reuse before recycling',
        }
      : undefined,
  };
}
