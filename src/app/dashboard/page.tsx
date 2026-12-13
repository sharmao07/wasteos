import { Suspense } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  KeyRound,
  Recycle,
  ScanLine,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { VerifiedBanner } from '@/components/verified-banner';
import { NumberTicker } from '@/components/magic/number-ticker';
import { WasteIllustration } from '@/components/magic/waste-illustration';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getWorkspaceContext } from '@/lib/auth';
import { getIntegrationStatus } from '@/lib/env';
import { loadOpsDashboardData, type OpsDashboardPayload } from '@/lib/ops-service';
import { createServerSupabase } from '@/lib/supabase/server';

async function DashboardContent() {
  const [ctx, status] = await Promise.all([
    getWorkspaceContext(),
    Promise.resolve(getIntegrationStatus()),
  ]);

  let opsData: OpsDashboardPayload | null = null;
  if (ctx.authenticated && ctx.activeOrganization) {
    const supabase = await createServerSupabase();
    if (supabase) {
      try {
        opsData = await loadOpsDashboardData(supabase, ctx);
      } catch {
        opsData = null;
      }
    }
  }

  const overview = opsData?.analytics.overview;
  const contamination = opsData?.analytics.contamination;
  const collections = opsData?.analytics.collections;
  const recentItems = opsData?.items.filter((i) => !i.isTestRecord).slice(0, 5) ?? [];

  return (
    <div className="flex flex-col gap-8">
      {/* Header Band */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              Workspace Overview
            </h1>
            {ctx.activeOrganization && (
              <Badge variant="lime" className="font-mono">
                {ctx.activeOrganization.name}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {ctx.authenticated && ctx.profile
              ? `Signed in as ${ctx.profile.displayName} (${ctx.activeMembership?.role ?? 'member'}).`
              : 'Organization-isolated circular recovery and facility waste ledger.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button render={<Link href="/scan" />} variant="acid" size="sm">
            <ScanLine className="size-4" />
            New Scan
          </Button>
          <Button render={<Link href="/reloop" />} variant="outline" size="sm">
            <Recycle className="size-4" />
            ReLoop Market
          </Button>
        </div>
      </div>

      <VerifiedBanner />

      {!ctx.configured && (
        <Alert>
          <KeyRound className="size-4" />
          <AlertTitle>Supabase configuration pending</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed">
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code>.env.local</code>, then apply
            database migrations to activate live auth and organization data.
          </AlertDescription>
        </Alert>
      )}

      {ctx.configured && !ctx.authenticated && (
        <Alert>
          <ShieldCheck className="size-4" />
          <AlertTitle>Sign in required for workspace records</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>
              You are viewing the unauthenticated workspace shell. Sign in on <code>/login</code> to
              load organization metrics, locations, and recovery listings.
            </span>
            <Button render={<Link href="/login" />} variant="acid" size="sm">
              Go to Sign in
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Primary KPI Ledger Strip */}
      <section className="grid divide-y divide-border overflow-hidden rounded-md border border-border bg-card shadow-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="flex flex-col justify-between gap-3 border-t-3 border-t-[var(--acid-lime)] bg-[var(--acid-lime)]/10 p-5">
          <span className="font-mono text-xs text-muted-foreground">Verified Diverted</span>
          <div className="flex items-baseline gap-2">
            <span className="tabular-nums text-3xl font-semibold tracking-tight text-primary">
              {overview ? <NumberTicker value={overview.verifiedDivertedKg} decimals={2} /> : '—'}
            </span>
            <span className="font-mono text-xs text-muted-foreground">kg</span>
          </div>
          <span className="text-xs text-muted-foreground">
            {overview
              ? `${overview.verifiedRecoveredCount} verified handover(s)`
              : 'Sign in to view verified kg'}
          </span>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t-3 border-t-[#2c5e73] p-5">
          <span className="font-mono text-xs text-muted-foreground">Items Scanned</span>
          <span className="tabular-nums text-3xl font-semibold tracking-tight text-foreground">
            {overview ? <NumberTicker value={overview.itemsScanned} /> : '—'}
          </span>
          <span className="text-xs text-muted-foreground">
            {overview ? `${overview.reloopRouted} routed to ReLoop` : 'Production items only'}
          </span>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t-3 border-t-[#b45309] p-5">
          <span className="font-mono text-xs text-muted-foreground">Contamination Rate</span>
          <span className="tabular-nums text-3xl font-semibold tracking-tight text-foreground">
            {contamination ? <NumberTicker value={contamination.ratePct} suffix="%" /> : '—'}
          </span>
          <span className="text-xs text-muted-foreground">
            {contamination
              ? `${contamination.contaminatedCount} flagged item(s)`
              : 'Tracked per facility location'}
          </span>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t-3 border-t-primary p-5">
          <span className="font-mono text-xs text-muted-foreground">Open ReLoop Listings</span>
          <span className="tabular-nums text-3xl font-semibold tracking-tight text-foreground">
            {collections ? <NumberTicker value={collections.openListings} /> : '—'}
          </span>
          <span className="text-xs text-muted-foreground">
            {collections
              ? `${collections.claimedListings} claimed · ${collections.collectedListings} collected`
              : 'Partner claims & pickups'}
          </span>
        </div>
      </section>

      {/* Asymmetric Body: Recent Item Ledger + Quick Workflow Directory */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        {/* Left: Recent Activity Ledger */}
        <div className="flex flex-col border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-foreground">Recent Facility Ledger</h2>
            <Button render={<Link href="/ops" />} variant="link" size="xs" className="h-auto p-0">
              Full Operations
              <ArrowUpRight className="size-3.5" />
            </Button>
          </div>

          {recentItems.length === 0 ? (
            <div className="flex flex-col items-start gap-3 p-6 text-sm text-muted-foreground">
              <WasteIllustration className="h-20 w-28" />
              <p>
                {ctx.authenticated
                  ? 'No scanned items recorded yet for this organization.'
                  : 'Sign in or try the bundled sample scans in AI Scanner to inspect detection and rule workflows.'}
              </p>
              <Button render={<Link href="/scan" />} variant="outline" size="sm">
                Open AI Scanner
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{item.title}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {item.materialKey} · {item.locationName}
                    </p>
                  </div>
                  <Badge
                    variant={item.currentStatus === 'recovered' ? 'lime' : 'outline'}
                    className="shrink-0 font-mono"
                  >
                    {item.currentStatus}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Workflow Launchpad & Environment */}
        <div className="flex flex-col gap-4">
          <div className="grid divide-y divide-border border border-border bg-card">
            <Link
              href="/scan"
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center gap-3">
                <ScanLine className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">AI Waste Scanner</p>
                  <p className="text-xs text-muted-foreground">
                    Detect objects, bounding boxes &amp; local rules
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>

            <Link
              href="/reloop"
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center gap-3">
                <Recycle className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">ReLoop Marketplace</p>
                  <p className="text-xs text-muted-foreground">
                    Claim, collect &amp; verify circular handovers
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>

            <Link
              href="/ops"
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">Waste Operations</p>
                  <p className="text-xs text-muted-foreground">
                    Contamination analytics, CSV exports &amp; admin
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>

            <Link
              href="/settings"
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center gap-3">
                <Settings className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">Workspace Settings</p>
                  <p className="text-xs text-muted-foreground">
                    Profile, memberships &amp; facility locations
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>
          </div>

          <div className="flex items-center justify-between border border-border bg-[var(--surface-sunken)]/60 px-4 py-3 font-mono text-xs text-muted-foreground">
            <span>Locations: {ctx.locations.length}</span>
            <span>Gemini: {status.geminiConfigured ? status.geminiModel : 'Unconfigured'}</span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<WorkspaceSkeleton />}>
        <DashboardContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
