import type {
  DetectedWasteItem,
  Organization,
  RuleDecision,
  RuleDecisionStatus,
  WasteCategory,
  WasteRule,
} from './types';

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
    rules.find((r) => r.orgId === org.id && item.materialKey !== 'unknown');

  const hasLithiumOrEwaste =
    item.hazards.includes('lithium_ion_battery') ||
    item.materialKey === 'lithium_electronics' ||
    item.materials.some((m) => ['electronics', 'battery', 'lithium'].includes(m.toLowerCase()));

  const hasContamination =
    item.contaminationFlags.length > 0 && clarifications?.isCleanAfterRinse !== true;

  const isUnknownMaterial = item.materialKey === 'unknown';
  const lowConfidence = item.confidence < CONFIDENCE_THRESHOLD || (item.uncertain && isUnknownMaterial);

  if (
    (lowConfidence || isUnknownMaterial) &&
    clarifications?.isCleanAfterRinse === undefined &&
    clarifications?.powersOn === undefined
  ) {
    return {
      detected: item,
      finalCategory: 'uncertain',
      decisionStatus: 'manual_review_needed',
      acceptedLocally: false,
      requiresHumanReview: true,
      reason: isUnknownMaterial
        ? 'Material could not be reliably matched to a facility stream. Manual inspection required before binning.'
        : `Vision confidence is ${(item.confidence * 100).toFixed(0)}%, below the 70% threshold. Confirm item condition before routing.`,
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

    const needsConditionClarification =
      clarifications?.powersOn === undefined && item.condition !== 'clean';

    return {
      detected: item,
      finalCategory: 'e_waste',
      decisionStatus: needsConditionClarification
        ? 'requires_clarification'
        : item.hazards.includes('lithium_ion_battery')
          ? 'manual_review_needed'
          : 'accepted',
      acceptedLocally: true,
      requiresHumanReview: item.hazards.includes('lithium_ion_battery'),
      clarificationKind: needsConditionClarification ? 'powers_on' : undefined,
      clarificationPrompt: needsConditionClarification
        ? 'Does this electronic device still power on cleanly without battery swelling?'
        : undefined,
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
  let decisionStatus: RuleDecisionStatus = acceptedLocally ? 'accepted' : 'rejected';
  let clarificationKind: RuleDecision['clarificationKind'];
  let clarificationPrompt: string | undefined;
  let reason =
    matchedRule?.specialHandling ??
    (matchedRule
      ? `Matched local ${org.name} disposal policy.`
      : `No specific facility acceptance rule found for ${item.materialKey} at ${org.name}; defaulting safely to General Waste.`);
  const prepSteps: string[] = [];

  if (matchedRule?.prepInstructions) {
    prepSteps.push(matchedRule.prepInstructions);
  }

  if (hasContamination && matchedRule?.rejectIfContaminated && org.strictContamination) {
    finalCategory = 'general_waste';
    acceptedLocally = false;
    decisionStatus = 'requires_clarification';
    clarificationKind = 'rinse';
    clarificationPrompt =
      'Can this container be rinsed free of residue before placing it in recycling?';
    reason = `Contamination (${item.contaminationFlags.join(', ')}) disqualifies this from ${org.name} recycling unless rinsed clean.`;
    prepSteps.unshift(
      'Rinse residue for 5 seconds and dry before recycling, otherwise route to General Waste.'
    );
  } else if (
    (item.materialKey === 'pla_bioplastic' || item.materialKey === 'organic_food') &&
    !org.industrialComposting
  ) {
    finalCategory = 'general_waste';
    acceptedLocally = false;
    decisionStatus = 'rejected';
    reason =
      item.materialKey === 'pla_bioplastic'
        ? `${org.name} lacks an industrial composting contract; PLA #7 bioplastics do not break down in curbside bins.`
        : `${org.name} lacks commercial organics pickup; food scraps cannot be accepted in recycling or compost streams here.`;
  } else if (
    (item.materialKey === 'pla_bioplastic' || item.materialKey === 'organic_food') &&
    org.industrialComposting
  ) {
    finalCategory = 'organic_compost';
    acceptedLocally = true;
    decisionStatus = 'accepted';
    reason =
      item.materialKey === 'pla_bioplastic'
        ? `${org.name} routes PLA #7 bioplastics directly to its commercial anaerobic digester.`
        : `${org.name} accepts food scraps in its commercial organics collection stream.`;
  } else if (!matchedRule) {
    finalCategory = 'general_waste';
    acceptedLocally = false;
    decisionStatus = 'rejected';
  }

  const reusable = item.condition === 'working' || item.condition === 'repairable';

  return {
    detected: item,
    finalCategory,
    decisionStatus,
    acceptedLocally,
    requiresHumanReview: false,
    clarificationKind,
    clarificationPrompt,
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
