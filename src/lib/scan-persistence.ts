import { evaluateWasteRules } from './rules-engine';
import type { DetectedWasteItem, Organization, RuleDecision, WasteRule } from './types';

export type SaveScanAction = 'save_scanned' | 'mark_disposed' | 'flag_review';

export interface SupabaseLikeClient {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  storage?: {
    from: (bucket: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  };
}

export async function fetchRulesForOrganization(
  supabase: SupabaseLikeClient,
  orgId: string
): Promise<WasteRule[]> {
  const { data, error } = await supabase
    .from('waste_rules')
    .select(
      'id, org_id, material_key, material_label, disposal_category, accepted, reject_if_contaminated, prep_instructions, special_handling, source_name, updated_at'
    )
    .or(`org_id.is.null,org_id.eq.${orgId}`);

  if (error) {
    throw new Error(`Unable to load organization waste rules: ${error.message}`);
  }

  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    orgId: (r.org_id as string | null) ?? null,
    materialKey: String(r.material_key),
    materialLabel: String(r.material_label),
    disposalCategory: r.disposal_category as WasteRule['disposalCategory'],
    accepted: Boolean(r.accepted),
    rejectIfContaminated: Boolean(r.reject_if_contaminated),
    prepInstructions: String(r.prep_instructions),
    specialHandling: (r.special_handling as string | null) ?? null,
    sourceName: String(r.source_name),
    updatedAt: String(r.updated_at ?? '2026-12-01'),
  }));
}

export async function persistScannedItem(params: {
  supabase: SupabaseLikeClient;
  userId: string;
  org: Organization;
  locationId: string | null;
  detected: DetectedWasteItem;
  clarifications?: { isCleanAfterRinse?: boolean; powersOn?: boolean };
  action: SaveScanAction;
  imagePath?: string | null;
  rawModel?: string;
}): Promise<{
  itemId: string;
  currentStatus: 'scanned' | 'disposed' | 'flagged';
  decision: RuleDecision;
}> {
  const {
    supabase,
    userId,
    org,
    locationId,
    detected,
    clarifications,
    action,
    imagePath = null,
    rawModel,
  } = params;

  if (locationId) {
    const { data: loc, error: locErr } = await supabase
      .from('locations')
      .select('id, org_id')
      .eq('id', locationId)
      .eq('org_id', org.id)
      .maybeSingle();

    if (locErr || !loc) {
      throw new Error('Selected facility location does not belong to this organization.');
    }
  }

  const rules = await fetchRulesForOrganization(supabase, org.id);
  const decision = evaluateWasteRules(detected, org, rules, clarifications);

  const { data: insertedItem, error: insertErr } = await supabase
    .from('items')
    .insert({
      org_id: org.id,
      location_id: locationId,
      created_by: userId,
      title: detected.label,
      image_path: imagePath,
      materials_json: detected.materials,
      material_key: detected.materialKey,
      ai_raw_result: {
        model: rawModel ?? null,
        explanation: detected.explanation ?? null,
        uncertain: Boolean(detected.uncertain),
        clarifications: clarifications ?? null,
        decisionStatus: decision.decisionStatus,
        ruleCitation: decision.ruleCitation,
      },
      ai_category: detected.aiCategory ?? 'uncertain',
      final_category: decision.finalCategory,
      recommendation_summary: decision.reason,
      prep_steps: decision.prepSteps,
      condition: detected.condition,
      confidence: detected.confidence,
      contamination_flags: detected.contaminationFlags,
      hazards: detected.hazards,
      box_2d: detected.box_2d,
      estimated_weight_kg: detected.estimatedWeightKg,
      requires_human_review: decision.requiresHumanReview,
      current_status: 'scanned',
    })
    .select('id, current_status')
    .single();

  if (insertErr || !insertedItem) {
    throw new Error(insertErr?.message ?? 'Failed to save scanned item.');
  }

  const itemId = String(insertedItem.id);
  let currentStatus: 'scanned' | 'disposed' | 'flagged' = 'scanned';

  if (action === 'mark_disposed' || action === 'flag_review') {
    const targetStatus = action === 'mark_disposed' ? 'disposed' : 'flagged';
    const note =
      action === 'mark_disposed'
        ? `Confirmed disposal as ${decision.finalCategory} (${decision.ruleCitation.sourceName}).`
        : `Flagged for manual review: ${decision.reason}`;

    const { error: eventErr } = await supabase.from('status_events').insert({
      item_id: itemId,
      org_id: org.id,
      actor_id: userId,
      from_status: 'scanned',
      to_status: targetStatus,
      note,
    });

    if (eventErr) {
      throw new Error(`Item saved, but lifecycle transition failed: ${eventErr.message}`);
    }
    currentStatus = targetStatus;
  }

  return {
    itemId,
    currentStatus,
    decision,
  };
}
