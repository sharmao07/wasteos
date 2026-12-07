import { describe, expect, it } from 'vitest';
import { SEED_ORGANIZATIONS, SEED_WASTE_RULES } from '@/lib/demo-data';
import { evaluateWasteRules } from '@/lib/rules-engine';
import type { DetectedWasteItem } from '@/lib/types';

const campusOrg = SEED_ORGANIZATIONS[0];
const apartmentOrg = SEED_ORGANIZATIONS[1];

function makeDetected(overrides: Partial<DetectedWasteItem>): DetectedWasteItem {
  return {
    id: 'det-1',
    label: 'Sample Object',
    box_2d: [100, 100, 400, 400],
    materials: ['plastic'],
    materialKey: 'pet_plastic',
    condition: 'clean',
    confidence: 0.9,
    contaminationFlags: [],
    hazards: [],
    estimatedWeightKg: 0.25,
    ...overrides,
  };
}

describe('deterministic waste rules engine', () => {
  it('routes PLA bioplastic differently based on organization composting capability', () => {
    const plaCup = makeDetected({
      label: 'Compostable PLA Cold Cup',
      materialKey: 'pla_bioplastic',
      materials: ['PLA bioplastic #7'],
    });

    const campusDecision = evaluateWasteRules(plaCup, campusOrg, SEED_WASTE_RULES);
    const apartmentDecision = evaluateWasteRules(plaCup, apartmentOrg, SEED_WASTE_RULES);

    expect(campusDecision.finalCategory).toBe('organic_compost');
    expect(campusDecision.acceptedLocally).toBe(true);
    expect(campusDecision.decisionStatus).toBe('accepted');

    expect(apartmentDecision.finalCategory).toBe('general_waste');
    expect(apartmentDecision.acceptedLocally).toBe(false);
    expect(apartmentDecision.decisionStatus).toBe('rejected');
  });

  it('downgrades contaminated PET clamshell unless clarified clean after rinse', () => {
    const greasyClamshell = makeDetected({
      label: 'Takeout PET Clamshell',
      materialKey: 'pet_plastic',
      contaminationFlags: ['oil_residue'],
      condition: 'contaminated',
    });

    const beforeRinse = evaluateWasteRules(greasyClamshell, campusOrg, SEED_WASTE_RULES);
    expect(beforeRinse.finalCategory).toBe('general_waste');
    expect(beforeRinse.acceptedLocally).toBe(false);
    expect(beforeRinse.decisionStatus).toBe('requires_clarification');

    const afterRinse = evaluateWasteRules(greasyClamshell, campusOrg, SEED_WASTE_RULES, {
      isCleanAfterRinse: true,
    });
    expect(afterRinse.finalCategory).toBe('recyclable');
    expect(afterRinse.acceptedLocally).toBe(true);
    expect(afterRinse.decisionStatus).toBe('accepted');
  });

  it('requires human review when vision confidence is below 70% or material is unknown', () => {
    const blurryItem = makeDetected({
      confidence: 0.54,
    });

    const decision = evaluateWasteRules(blurryItem, campusOrg, SEED_WASTE_RULES);
    expect(decision.finalCategory).toBe('uncertain');
    expect(decision.requiresHumanReview).toBe(true);
    expect(decision.decisionStatus).toBe('manual_review_needed');

    const unknownItem = makeDetected({
      materialKey: 'unknown',
      confidence: 0.85,
      uncertain: true,
    });
    const unknownDecision = evaluateWasteRules(unknownItem, campusOrg, SEED_WASTE_RULES);
    expect(unknownDecision.finalCategory).toBe('uncertain');
    expect(unknownDecision.decisionStatus).toBe('manual_review_needed');
  });

  it('routes lithium electronics to e_waste and recommends ReLoop repair when powers on', () => {
    const laptop = makeDetected({
      label: 'Older Laptop',
      materialKey: 'lithium_electronics',
      materials: ['aluminum', 'electronics', 'lithium'],
      condition: 'repairable',
      hazards: ['lithium_ion_battery'],
    });

    const decision = evaluateWasteRules(laptop, campusOrg, SEED_WASTE_RULES, {
      powersOn: true,
    });
    expect(decision.finalCategory).toBe('e_waste');
    expect(decision.requiresHumanReview).toBe(true);
    expect(decision.decisionStatus).toBe('manual_review_needed');
    expect(decision.reloopRecommendation?.suggestedRoute).toBe('repair');
  });
});
