'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MapPin,
  Plus,
  Recycle,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { NumberTicker } from '@/components/magic/number-ticker';
import { WasteIllustration } from '@/components/magic/waste-illustration';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { canVerifyRecovery, computeReloopMetrics } from '@/lib/lifecycle';
import type {
  FacilityLocation,
  ListingStatus,
  MarketplaceListing,
  MemberRole,
  Organization,
} from '@/lib/types';

interface ReloopMarketplaceProps {
  authenticated: boolean;
  userId: string | null;
  userRole: MemberRole | null;
  activeOrganization: Organization | null;
  locations: FacilityLocation[];
  initialListings: MarketplaceListing[];
}

function statusBadge(status: ListingStatus) {
  switch (status) {
    case 'listed':
      return { label: 'Open (Listed)', variant: 'outline' as const };
    case 'claimed':
      return { label: 'Claimed', variant: 'secondary' as const };
    case 'collected':
      return { label: 'Collected (Unverified)', variant: 'secondary' as const };
    case 'recovered':
      return { label: 'Verified Recovered', variant: 'default' as const };
    case 'unavailable':
      return { label: 'Unavailable', variant: 'destructive' as const };
  }
}

export function ReloopMarketplace({
  authenticated,
  userId,
  userRole,
  activeOrganization,
  locations,
  initialListings,
}: ReloopMarketplaceProps) {
  const router = useRouter();
  const [listings, setListings] = useState<MarketplaceListing[]>(initialListings);
  const [scope, setScope] = useState<'all' | 'mine' | 'claims'>('all');
  const [routeFilter, setRouteFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [confirmClaimId, setConfirmClaimId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPartnerOrAdmin = userRole ? canVerifyRecovery(userRole) : false;

  const orgMetrics = useMemo(() => {
    const orgScoped = activeOrganization
      ? listings.filter((l) => l.orgId === activeOrganization.id)
      : listings;
    return computeReloopMetrics(orgScoped);
  }, [listings, activeOrganization]);

  const filteredListings = useMemo(() => {
    return listings.filter((l) => {
      if (scope === 'mine' && l.createdBy !== userId) return false;
      if (scope === 'claims' && l.claimedBy !== userId) return false;
      if (routeFilter !== 'all' && l.routeType !== routeFilter) return false;
      if (categoryFilter !== 'all' && l.finalCategory !== categoryFilter) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (locationFilter !== 'all' && l.pickupLocationId !== locationFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${l.title} ${l.materialKey} ${l.orgName} ${l.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, scope, userId, routeFilter, categoryFilter, statusFilter, locationFilter, search]);

  async function handleClaimListing(listingId: string) {
    setErrorMsg(null);
    setClaimingId(listingId);
    try {
      const res = await fetch(`/api/reloop/listings/${listingId}/claim`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Failed to claim listing.');
        return;
      }
      setConfirmClaimId(null);
      const refreshRes = await fetch('/api/reloop/listings');
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        setListings(refreshData.listings ?? []);
      }
      router.refresh();
    } catch {
      setErrorMsg('Network error while claiming listing.');
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              ReLoop Recovery Marketplace
            </h1>
            {userRole && (
              <Badge variant="lime" className="font-mono text-xs">
                {userRole}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Route eligible scanned items through reuse, repair, donation, resale, or certified recycling with verified handover weight.
          </p>
        </div>

        <Button render={<Link href="/reloop/create" />} variant="acid" disabled={!authenticated}>
          <Plus className="size-4" />
          <span>Create Recovery Listing</span>
        </Button>
      </div>

      {!authenticated && (
        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Sign in to access ReLoop listings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>
              Marketplace listings, partner claims, and recovery verification are scoped by Supabase Auth and organization RLS.
            </span>
            <Button render={<Link href="/login" />} size="sm">
              Sign in
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {errorMsg && (
        <Alert variant="destructive" data-testid="reloop-error-alert">
          <AlertCircle className="size-4" />
          <AlertTitle>Action could not be completed</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}

      {/* Impact & Pipeline Metrics (Strictly Separating Pending vs Verified) */}
      {authenticated && (
        <section className="grid divide-y divide-border border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Open / Pending</span>
            <div className="flex items-center gap-2">
              <Recycle className="size-4 text-primary" />
              <span className="tabular-nums text-2xl font-semibold text-foreground">
                <NumberTicker value={orgMetrics.openListings} />
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {orgMetrics.totalListings} total in {activeOrganization?.name ?? 'workspace'}
            </span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Claimed &amp; Transit</span>
            <div className="flex items-center gap-2">
              <Truck className="size-4 text-[#8a5a2b]" />
              <span className="tabular-nums text-2xl font-semibold text-foreground">
                <NumberTicker value={orgMetrics.claimedListings + orgMetrics.collectedListings} />
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {orgMetrics.claimedListings} claimed · {orgMetrics.collectedListings} collected
            </span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Verified Recovered</span>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-primary" />
              <span className="tabular-nums text-2xl font-semibold text-foreground">
                <NumberTicker value={orgMetrics.verifiedRecoveredCount} />
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              Weight &amp; evidence verified
            </span>
          </div>

          <div className="flex flex-col justify-between gap-2 bg-[var(--acid-lime)]/15 p-4">
            <span className="font-mono text-xs text-[var(--acid-lime-ink)]">Verified Weight</span>
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              <span className="tabular-nums text-2xl font-semibold text-primary">
                <NumberTicker value={orgMetrics.verifiedDivertedKg} decimals={2} suffix=" kg" />
              </span>
            </div>
            <div className="flex flex-wrap gap-1 text-[10px] text-muted-foreground">
              {(['reuse', 'repair', 'donate', 'resale', 'recycle'] as const).map((r) => (
                <span key={r} className="font-mono">
                  {r}:{orgMetrics.routeBreakdown[r]}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Marketplace Views & Filters */}
      {authenticated && (
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <Tabs value={scope} onValueChange={(v) => setScope((v as 'all' | 'mine' | 'claims') || 'all')}>
                <TabsList>
                  <TabsTrigger value="all">Marketplace</TabsTrigger>
                  <TabsTrigger value="mine">My Listings</TabsTrigger>
                  <TabsTrigger value="claims">My Collections</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative w-full md:w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search title, material, org..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Select value={routeFilter} onValueChange={(v) => setRouteFilter(v ?? 'all')}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter by route" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All routes</SelectItem>
                    <SelectItem value="reuse">Reuse</SelectItem>
                    <SelectItem value="repair">Repair</SelectItem>
                    <SelectItem value="donate">Donation</SelectItem>
                    <SelectItem value="resale">Resale</SelectItem>
                    <SelectItem value="recycle">Recycling</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? 'all')}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter by category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All categories</SelectItem>
                    <SelectItem value="e_waste">E-Waste</SelectItem>
                    <SelectItem value="reusable_donatable">Reusable / Donatable</SelectItem>
                    <SelectItem value="recyclable">Recyclable</SelectItem>
                    <SelectItem value="organic_compost">Organic / Compost</SelectItem>
                    <SelectItem value="general_waste">General Waste</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="listed">Open (Listed)</SelectItem>
                    <SelectItem value="claimed">Claimed</SelectItem>
                    <SelectItem value="collected">Collected</SelectItem>
                    <SelectItem value="recovered">Verified Recovered</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select value={locationFilter} onValueChange={(v) => setLocationFilter(v ?? 'all')}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter by location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All locations</SelectItem>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.name} ({loc.buildingCode})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>

          <CardContent>
            {filteredListings.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
                <WasteIllustration className="h-24 w-32" />
                <p className="text-sm font-medium text-foreground">No recovery listings match these filters</p>
                <p className="max-w-md text-xs text-muted-foreground">
                  Scan an eligible item on /scan first, then publish it to ReLoop so recovery partners can claim and verify it.
                </p>
                <Button render={<Link href="/reloop/create" />} variant="outline" size="sm" className="mt-1">
                  Create Listing from Scan
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredListings.map((listing) => {
                  const badge = statusBadge(listing.status);
                  const isOwnOrg = activeOrganization?.id === listing.orgId;
                  const canClaimThis =
                    listing.status === 'listed' &&
                    isPartnerOrAdmin &&
                    (isOwnOrg || listing.isCrossOrgOpen);

                  const stages = ['listed', 'claimed', 'collected', 'recovered'] as const;
                  const stageIdx = Math.max(0, stages.indexOf(listing.status as (typeof stages)[number]));
                  const topAccent =
                    listing.status === 'recovered'
                      ? 'border-t-4 border-t-[var(--acid-lime)]'
                      : listing.status === 'collected'
                        ? 'border-t-4 border-t-[#2c5e73]'
                        : listing.status === 'claimed'
                          ? 'border-t-4 border-t-[#b45309]'
                          : 'border-t-4 border-t-primary';

                  return (
                    <Card
                      key={listing.id}
                      data-testid={`listing-card-${listing.id}`}
                      className={`flex flex-col justify-between ${topAccent}`}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            <Badge variant="outline" className="font-mono text-[11px] uppercase">
                              {listing.routeType}
                            </Badge>
                            {listing.isCrossOrgOpen && (
                              <Badge variant="secondary" className="text-[10px]">
                                Partner Network Open
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            Qty {listing.quantity}
                          </span>
                        </div>
                        <CardTitle className="pt-1 text-base">{listing.title}</CardTitle>
                        <CardDescription className="text-xs">
                          {listing.orgName} ({listing.orgRegion}) • {listing.materialKey}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="flex flex-col gap-3 text-xs text-muted-foreground">
                        {/* 4-Step Lifecycle Progress Stepper */}
                        <div className="grid grid-cols-4 gap-1" aria-label={`Lifecycle stage: ${listing.status}`}>
                          {stages.map((st, idx) => (
                            <div key={st} className="flex flex-col gap-1">
                              <div
                                className={`h-1.5 rounded-full ${
                                  idx <= stageIdx ? 'bg-primary' : 'bg-muted'
                                }`}
                              />
                              <span
                                className={`font-mono text-[9px] uppercase ${
                                  idx === stageIdx ? 'font-semibold text-foreground' : 'text-muted-foreground/80'
                                }`}
                              >
                                {st}
                              </span>
                            </div>
                          ))}
                        </div>

                        {listing.description && (
                          <p className="line-clamp-2 text-foreground">{listing.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            <span>
                              {listing.pickupLocationName
                                ? `${listing.pickupLocationName} (${listing.pickupBuildingCode})`
                                : 'Exact pickup address shared after claim'}
                            </span>
                          </span>
                          <span className="tabular-nums">
                            {listing.status === 'recovered' && listing.verifiedWeightKg
                              ? `Verified: ${listing.verifiedWeightKg.toFixed(2)} kg`
                              : `Est: ${listing.estimatedWeightKg.toFixed(2)} kg`}
                          </span>
                        </div>
                      </CardContent>

                      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                        <Button render={<Link href={`/reloop/${listing.id}`} />} variant="outline" size="xs">
                          <span>View details &amp; timeline</span>
                          <ArrowRight data-icon="inline-end" />
                        </Button>

                        {canClaimThis &&
                          (confirmClaimId === listing.id ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="xs"
                                disabled={claimingId === listing.id}
                                onClick={() => handleClaimListing(listing.id)}
                                data-testid={`confirm-claim-${listing.id}`}
                              >
                                <ClipboardCheck className="size-3.5" />
                                <span>{claimingId === listing.id ? 'Claiming...' : 'Confirm Claim'}</span>
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => setConfirmClaimId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => setConfirmClaimId(listing.id)}
                              data-testid={`claim-btn-${listing.id}`}
                            >
                              Claim Listing
                            </Button>
                          ))}
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
