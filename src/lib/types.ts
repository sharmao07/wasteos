export type OrgType = 'campus' | 'apartment' | 'office' | 'operator';

export type MemberRole = 'student' | 'partner' | 'org_admin' | 'platform_admin';

export type WasteCategory =
  | 'recyclable'
  | 'general_waste'
  | 'organic_compost'
  | 'e_waste'
  | 'reusable_donatable'
  | 'hazardous'
  | 'uncertain';

export type ItemStatus =
  | 'scanned'
  | 'disposed'
  | 'listed'
  | 'claimed'
  | 'collected'
  | 'recovered'
  | 'flagged';

export type RouteType = 'reuse' | 'repair' | 'donate' | 'resale' | 'recycle';

export type ListingStatus = 'listed' | 'claimed' | 'collected' | 'recovered' | 'unavailable';

export type RuleDecisionStatus =
  | 'accepted'
  | 'rejected'
  | 'requires_clarification'
  | 'manual_review_needed';

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  isDemoAccount: boolean;
}

export interface Organization {
  id: string;
  slug: string;
  name: string;
  orgType: OrgType;
  region: string;
  industrialComposting: boolean;
  strictContamination: boolean;
  isDemoOrg?: boolean;
}

export interface Membership {
  id: string;
  userId: string;
  orgId: string;
  role: MemberRole;
  isActive: boolean;
  organization?: Organization;
}

export interface FacilityLocation {
  id: string;
  orgId: string;
  name: string;
  buildingCode: string;
  zoneNotes?: string | null;
}

export interface WasteRule {
  id: string;
  orgId: string | null;
  materialKey: string;
  materialLabel: string;
  disposalCategory: WasteCategory;
  accepted: boolean;
  rejectIfContaminated: boolean;
  prepInstructions: string;
  specialHandling?: string | null;
  sourceName: string;
  updatedAt: string;
}

export interface DetectedWasteItem {
  id: string;
  label: string;
  box_2d: [number, number, number, number];
  materials: string[];
  materialKey: string;
  aiCategory?: WasteCategory;
  condition: 'working' | 'repairable' | 'broken' | 'contaminated' | 'clean';
  confidence: number;
  explanation?: string;
  uncertain?: boolean;
  contaminationFlags: string[];
  hazards: string[];
  estimatedWeightKg: number;
}

export interface RuleDecision {
  detected: DetectedWasteItem;
  finalCategory: WasteCategory;
  decisionStatus: RuleDecisionStatus;
  acceptedLocally: boolean;
  requiresHumanReview: boolean;
  clarificationKind?: 'rinse' | 'powers_on';
  clarificationPrompt?: string;
  reason: string;
  prepSteps: string[];
  ruleCitation: {
    ruleId: string;
    facilityName: string;
    sourceName: string;
    updatedAt: string;
  };
  reloopRecommendation?: {
    eligible: boolean;
    priority: 1 | 2 | 3 | 4 | 5;
    suggestedRoute: RouteType;
    headline: string;
  };
}

export interface StatusEvent {
  id: string;
  itemId: string;
  orgId: string;
  actorId: string;
  actorName: string;
  fromStatus: ItemStatus | null;
  toStatus: ItemStatus;
  note: string;
  weightVerifiedKg?: number | null;
  createdAt: string;
}

export interface WasteItemRecord {
  id: string;
  orgId: string;
  locationId: string | null;
  locationName: string;
  title: string;
  materials: string[];
  finalCategory: WasteCategory;
  condition: DetectedWasteItem['condition'];
  confidence: number;
  contaminationFlags: string[];
  hazards: string[];
  estimatedWeightKg: number;
  currentStatus: ItemStatus;
  routeType?: RouteType;
  createdAt: string;
  events: StatusEvent[];
}

export interface DemoPersonaSpec {
  key: 'student' | 'partner' | 'org_admin';
  label: string;
  role: MemberRole;
  description: string;
  configured: boolean;
}

export interface MarketplaceListing {
  id: string;
  itemId: string;
  orgId: string;
  orgName: string;
  orgRegion: string;
  pickupLocationId: string | null;
  pickupLocationName: string | null;
  pickupBuildingCode: string | null;
  routeType: RouteType;
  title: string;
  description: string | null;
  itemCondition: string;
  quantity: number;
  conditionNotes: string | null;
  pickupWindow: string | null;
  status: ListingStatus;
  isCrossOrgOpen: boolean;
  createdBy: string | null;
  claimedBy: string | null;
  claimedOrgId: string | null;
  materialKey: string;
  finalCategory: WasteCategory;
  estimatedWeightKg: number;
  verifiedWeightKg: number | null;
  evidencePath: string | null;
  completionNotes: string | null;
  claimedAt: string | null;
  collectedAt: string | null;
  recoveredAt: string | null;
  createdAt: string;
}

export interface ReloopMetricsSummary {
  totalListings: number;
  openListings: number;
  claimedListings: number;
  collectedListings: number;
  verifiedRecoveredCount: number;
  verifiedDivertedKg: number;
  routeBreakdown: Record<RouteType, number>;
}
