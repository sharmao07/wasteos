import { cookies } from 'next/headers';
import { createServerSupabase } from './supabase/server';
import { getIntegrationStatus } from './env';
import type { FacilityLocation, Membership, Organization, Profile } from './types';

export const ACTIVE_ORG_COOKIE = 'wasteos_active_org';

export interface WorkspaceContext {
  configured: boolean;
  authenticated: boolean;
  userId: string | null;
  profile: Profile | null;
  memberships: Membership[];
  activeMembership: Membership | null;
  activeOrganization: Organization | null;
  locations: FacilityLocation[];
}

export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  const status = getIntegrationStatus();
  if (!status.supabasePublicConfigured) {
    return {
      configured: false,
      authenticated: false,
      userId: null,
      profile: null,
      memberships: [],
      activeMembership: null,
      activeOrganization: null,
      locations: [],
    };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return {
      configured: false,
      authenticated: false,
      userId: null,
      profile: null,
      memberships: [],
      activeMembership: null,
      activeOrganization: null,
      locations: [],
    };
  }

  // Always verify user via supabase.auth.getUser(), never trusting unverified cookies alone.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      configured: true,
      authenticated: false,
      userId: null,
      profile: null,
      memberships: [],
      activeMembership: null,
      activeOrganization: null,
      locations: [],
    };
  }

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('id, email, display_name, avatar_url, is_demo_account')
    .eq('id', user.id)
    .maybeSingle();

  const { data: membershipRows } = await supabase
    .from('memberships')
    .select(
      'id, user_id, org_id, role, is_active, organizations(id, slug, name, org_type, region, industrial_composting, strict_contamination, is_demo_org)'
    )
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true });

  const memberships: Membership[] = (membershipRows ?? []).map((row) => {
    const orgRaw = Array.isArray(row.organizations)
      ? row.organizations[0]
      : row.organizations;
    const organization: Organization | undefined = orgRaw
      ? {
          id: orgRaw.id,
          slug: orgRaw.slug,
          name: orgRaw.name,
          orgType: orgRaw.org_type,
          region: orgRaw.region,
          industrialComposting: orgRaw.industrial_composting,
          strictContamination: orgRaw.strict_contamination,
          isDemoOrg: orgRaw.is_demo_org,
        }
      : undefined;
    return {
      id: row.id,
      userId: row.user_id,
      orgId: row.org_id,
      role: row.role,
      isActive: row.is_active,
      organization,
    };
  });

  const cookieStore = await cookies();
  const preferredOrgId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;

  // Enforce membership check: active org must belong to verified memberships
  const activeMembership =
    memberships.find((m) => m.orgId === preferredOrgId) ?? memberships[0] ?? null;
  const activeOrganization = activeMembership?.organization ?? null;

  let locations: FacilityLocation[] = [];
  if (activeOrganization) {
    const { data: locRows } = await supabase
      .from('locations')
      .select('id, org_id, name, building_code, zone_notes')
      .eq('org_id', activeOrganization.id)
      .order('building_code', { ascending: true });

    locations = (locRows ?? []).map((loc) => ({
      id: loc.id,
      orgId: loc.org_id,
      name: loc.name,
      buildingCode: loc.building_code,
      zoneNotes: loc.zone_notes,
    }));
  }

  return {
    configured: true,
    authenticated: true,
    userId: user.id,
    profile: profileRow
      ? {
          id: profileRow.id,
          email: profileRow.email,
          displayName: profileRow.display_name,
          avatarUrl: profileRow.avatar_url,
          isDemoAccount: profileRow.is_demo_account,
        }
      : {
          id: user.id,
          email: user.email ?? '',
          displayName: user.user_metadata?.display_name ?? 'Workspace Member',
          avatarUrl: null,
          isDemoAccount: false,
        },
    memberships,
    activeMembership,
    activeOrganization,
    locations,
  };
}
