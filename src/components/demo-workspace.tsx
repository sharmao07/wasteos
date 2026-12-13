'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Lock,
  PackageCheck,
  Recycle,
  RotateCcw,
  ScanLine,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { BorderBeam } from '@/components/magic/border-beam';
import { NumberTicker } from '@/components/magic/number-ticker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SEED_WASTE_RULES } from '@/lib/demo-data';
import {
  DEMO_SANDBOX_LOCATIONS,
  DEMO_SANDBOX_ORG,
  INITIAL_DEMO_OPS_ITEMS,
  INITIAL_DEMO_RELOOP_LISTINGS,
  toDemoOpsListings,
  type DemoReloopListing,
} from '@/lib/demo-sandbox-data';
import { computeOpsAnalytics } from '@/lib/ops-analytics';
import { evaluateWasteRules } from '@/lib/rules-engine';
import { BUNDLED_SCAN_SAMPLES } from '@/lib/scan-samples';
import { boxToPercentageRect } from '@/lib/scan-schema';
import type { RuleDecision, RuleDecisionStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const MATERIAL_COLORS: Record<string, string> = {
  pet_plastic: '#2c5e73',
  pla_bioplastic: '#52796f',
  cardboard_paper: '#8a5a2b',
  lithium_electronics: '#b45309',
  organic_food: '#2e6f40',
  glass: '#0f766e',
  aluminum_can: '#475569',
  furniture_wood: '#6b4423',
  unknown: '#64748b',
};

const DEMO_SANDBOX_RULES = SEED_WASTE_RULES.map((rule) => ({
  ...rule,
  orgId: DEMO_SANDBOX_ORG.id,
}));

function decisionBadge(status: RuleDecisionStatus) {
  switch (status) {
    case 'accepted':
      return {
        label: 'Accepted',
        boxClass: 'border-emerald-400 bg-emerald-500/15',
        pillClass: 'bg-emerald-900 text-emerald-100',
      };
    case 'requires_clarification':
      return {
        label: 'Requires clarification',
        boxClass: 'border-amber-400 bg-amber-500/15',
        pillClass: 'bg-amber-900 text-amber-100',
      };
    case 'manual_review_needed':
      return {
        label: 'Manual review needed',
        boxClass: 'border-orange-400 bg-orange-500/15',
        pillClass: 'bg-orange-900 text-orange-100',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        boxClass: 'border-red-400 bg-red-500/15',
        pillClass: 'bg-red-900 text-red-100',
      };
  }
}

export function DemoWorkspace() {
  // 1. Scanner Demo State
  const [sampleId, setSampleId] = useState(BUNDLED_SCAN_SAMPLES[0].id);
  const [clarifications, setClarifications] = useState<
    Record<string, { isCleanAfterRinse?: boolean; powersOn?: boolean }>
  >({});
  const [selectedObjId, setSelectedObjId] = useState<string | null>(
    BUNDLED_SCAN_SAMPLES[0].detections[0]?.id ?? null
  );
  const [savePromptVisible, setSavePromptVisible] = useState(false);

  // 2. ReLoop + Ops Simulated State
  const [listings, setListings] = useState<DemoReloopListing[]>(INITIAL_DEMO_RELOOP_LISTINGS);
  const [opsItems, setOpsItems] = useState(INITIAL_DEMO_OPS_ITEMS);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const activeSample =
    BUNDLED_SCAN_SAMPLES.find((s) => s.id === sampleId) ?? BUNDLED_SCAN_SAMPLES[0];

  const decisions: RuleDecision[] = useMemo(() => {
    return activeSample.detections.map((item) =>
      evaluateWasteRules(item, DEMO_SANDBOX_ORG, DEMO_SANDBOX_RULES, clarifications[item.id])
    );
  }, [activeSample, clarifications]);

  const selectedDecision =
    decisions.find((d) => d.detected.id === selectedObjId) ?? decisions[0] ?? null;

  const opsAnalytics = useMemo(
    () =>
      computeOpsAnalytics(
        opsItems,
        toDemoOpsListings(listings),
        DEMO_SANDBOX_LOCATIONS
      ),
    [opsItems, listings]
  );

  function handleResetDemo() {
    setSampleId(BUNDLED_SCAN_SAMPLES[0].id);
    setClarifications({});
    setSelectedObjId(BUNDLED_SCAN_SAMPLES[0].detections[0]?.id ?? null);
    setSavePromptVisible(false);
    setListings(INITIAL_DEMO_RELOOP_LISTINGS);
    setOpsItems(INITIAL_DEMO_OPS_ITEMS);
    setDemoNotice('Demo sandbox reset to initial fictional campus state.');
  }

  function simulateListingStep(id: string, nextStatus: 'claimed' | 'collected' | 'recovered') {
    setListings((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const verifiedKg = nextStatus === 'recovered' ? l.estimatedWeightKg : l.verifiedWeightKg;
        return { ...l, status: nextStatus, verifiedWeightKg: verifiedKg };
      })
    );
    setOpsItems((prev) =>
      prev.map((item) => {
        const match = listings.find((l) => l.id === id);
        if (!match || item.id !== match.itemId) return item;
        return {
          ...item,
          currentStatus: nextStatus,
          verifiedWeightKg: nextStatus === 'recovered' ? item.estimatedWeightKg : item.verifiedWeightKg,
        };
      })
    );
    setDemoNotice(
      `Simulated transition to "${nextStatus}". This ephemeral action is isolated to your browser and does not write to Supabase.`
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Public Demo Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
              <span className="grid size-7 place-items-center rounded-sm bg-primary text-[var(--acid-lime)]">
                <Recycle className="size-4" />
              </span>
              <span>WasteOS</span>
            </Link>
            <Badge variant="lime" className="font-mono text-[11px]">
              Demo Sandbox
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetDemo}
              data-testid="reset-demo-button"
            >
              <RotateCcw className="size-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </Button>
            <Button render={<Link href="/login" />} variant="acid" size="sm">
              <span>Sign in / Create Account</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        {/* Sandbox Isolation Banner */}
        <Alert>
          <FlaskConical className="size-4" />
          <AlertTitle>Interactive Demo Workspace — Willowbrook Campus (Fictional)</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Explore AI Waste Intelligence, ReLoop Recovery, and Waste Operations without signing up.
              All data is isolated in browser memory; simulated recoveries never count toward real impact.
            </span>
          </AlertDescription>
        </Alert>

        {demoNotice && (
          <Alert data-testid="demo-notice-alert">
            <CheckCircle2 className="size-4" />
            <AlertTitle>Simulated Action</AlertTitle>
            <AlertDescription className="text-xs">{demoNotice}</AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="scanner" className="w-full">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1">
            <TabsTrigger value="scanner">
              <ScanLine className="size-4" />
              AI Waste Intelligence
            </TabsTrigger>
            <TabsTrigger value="reloop">
              <PackageCheck className="size-4" />
              ReLoop Recovery
            </TabsTrigger>
            <TabsTrigger value="ops">
              <BarChart3 className="size-4" />
              Waste Operations
            </TabsTrigger>
          </TabsList>

          {/* 1. AI Waste Intelligence Demo */}
          <TabsContent value="scanner" className="mt-5 flex flex-col gap-6">
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-4 lg:col-span-7">
                <div className="bg-obsidian-studio relative w-full overflow-hidden rounded-md border border-[#25352b] text-[#f4f2ec] shadow-md">
                  <BorderBeam durationSec={10} />
                  <div className="flex items-center justify-between border-b border-[#25352b]/90 bg-[#0b130e]/90 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#9db3a5]">
                    <span className="flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-[var(--acid-lime)]" />
                      DEMO VISION STUDIO · [0..1000] NORMALIZED
                    </span>
                    <span>{decisions.length} OBJECT(S) LOCKED</span>
                  </div>
                  <div className="relative w-full" data-testid="demo-overlay-container">
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 z-20 size-3.5 border-t-2 border-l-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 z-20 size-3.5 border-t-2 border-r-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 z-20 size-3.5 border-b-2 border-l-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute right-2 bottom-2 z-20 size-3.5 border-r-2 border-b-2 border-[var(--acid-lime)]/80" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeSample.imageUrl}
                      alt={activeSample.title}
                      className="block h-auto w-full select-none"
                    />
                    {decisions.map((decision, idx) => {
                      const rect = boxToPercentageRect(decision.detected.box_2d);
                      const isSelected = selectedDecision?.detected.id === decision.detected.id;
                      const meta = decisionBadge(decision.decisionStatus);
                      return (
                        <button
                          key={decision.detected.id}
                          type="button"
                          data-testid={`demo-bbox-${decision.detected.id}`}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedObjId(decision.detected.id)}
                          style={{
                            top: `${rect.topPct}%`,
                            left: `${rect.leftPct}%`,
                            width: `${rect.widthPct}%`,
                            height: `${rect.heightPct}%`,
                          }}
                          className={cn(
                            'absolute overflow-hidden cursor-pointer rounded-xs border-2 text-left transition-colors',
                            meta.boxClass,
                            isSelected
                              ? 'z-20 ring-2 ring-[var(--acid-lime)] ring-offset-2 ring-offset-[#0f1712]'
                              : 'z-10 opacity-85 hover:opacity-100'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-flex max-w-full items-center gap-1 truncate px-1.5 py-0.5 text-[11px] font-medium',
                              meta.pillClass
                            )}
                          >
                            <span>#{idx + 1}</span>
                            <span className="truncate">{decision.detected.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sample Switcher */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {BUNDLED_SCAN_SAMPLES.map((sample) => {
                    const active = sample.id === activeSample.id;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        data-testid={`demo-sample-${sample.id}`}
                        onClick={() => {
                          setSampleId(sample.id);
                          setSelectedObjId(sample.detections[0]?.id ?? null);
                          setSavePromptVisible(false);
                        }}
                        className={cn(
                          'flex flex-col gap-2 rounded-sm border bg-card p-2 text-left transition-colors hover:bg-muted/60',
                          active && 'border-primary bg-[var(--acid-lime)]/15 ring-1 ring-primary'
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sample.imageUrl}
                          alt={sample.title}
                          className="aspect-video w-full rounded-xs object-cover"
                        />
                        <span className="text-xs font-medium text-foreground">{sample.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Detection Results & Deterministic Rules */}
              <div className="flex flex-col gap-4 lg:col-span-5">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-display text-2xl font-normal">
                        Detected Objects ({decisions.length})
                      </CardTitle>
                      <Badge variant="outline" className="font-mono text-xs">
                        Precomputed Sample
                      </Badge>
                    </div>
                    <CardDescription>
                      Click any bounding box or card to inspect material classification and facility rules.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {decisions.map((decision) => {
                      const isSelected = selectedDecision?.detected.id === decision.detected.id;
                      const meta = decisionBadge(decision.decisionStatus);
                      return (
                        <div
                          key={decision.detected.id}
                          onClick={() => setSelectedObjId(decision.detected.id)}
                          className={cn(
                            'flex flex-col gap-2 rounded-sm border p-3 text-left transition-colors cursor-pointer',
                            isSelected ? 'border-primary bg-[var(--acid-lime)]/10' : 'hover:bg-muted/50'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {decision.detected.label}
                            </span>
                            <Badge variant="outline" className="font-mono text-[11px]">
                              {meta.label}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-muted-foreground">
                            <span>AI: {decision.detected.materialKey} ({Math.round(decision.detected.confidence * 100)}%)</span>
                            <span>·</span>
                            <span>Rule: {decision.finalCategory}</span>
                          </div>

                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {decision.reason}
                          </p>

                          {decision.clarificationKind === 'rinse' && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <HelpCircle className="size-3.5 text-amber-700" />
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClarifications((prev) => ({
                                    ...prev,
                                    [decision.detected.id]: {
                                      ...prev[decision.detected.id],
                                      isCleanAfterRinse: true,
                                    },
                                  }));
                                }}
                              >
                                Yes, rinsed clean
                              </Button>
                            </div>
                          )}

                          {decision.clarificationKind === 'powers_on' && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <HelpCircle className="size-3.5 text-amber-700" />
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClarifications((prev) => ({
                                    ...prev,
                                    [decision.detected.id]: {
                                      ...prev[decision.detected.id],
                                      powersOn: true,
                                    },
                                  }));
                                }}
                              >
                                Powers on cleanly
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <Button
                      type="button"
                      variant="acid"
                      className="mt-2 w-full"
                      onClick={() => setSavePromptVisible(true)}
                    >
                      <Lock className="size-4" />
                      <span>Save Scan to Real Organization</span>
                    </Button>

                    {savePromptVisible && (
                      <Alert data-testid="demo-auth-upsell">
                        <Lock className="size-4" />
                        <AlertTitle>Account required to save persistent records</AlertTitle>
                        <AlertDescription className="flex flex-col gap-2 pt-1 text-xs">
                          <span>
                            Saving scans, uploading private photos, and routing items to ReLoop require a
                            verified Supabase account.
                          </span>
                          <Button render={<Link href="/login" />} size="sm" variant="default" className="w-fit">
                            Sign in or Create Account
                            <ArrowRight className="size-3.5" />
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* 2. ReLoop Simulated Marketplace */}
          <TabsContent value="reloop" className="mt-5 flex flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              {listings.map((listing) => (
                <Card key={listing.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">{listing.title}</CardTitle>
                      <Badge
                        variant={listing.status === 'recovered' ? 'lime' : 'outline'}
                        className="font-mono text-xs"
                      >
                        {listing.status} (Simulated)
                      </Badge>
                    </div>
                    <CardDescription className="font-mono text-xs">
                      {listing.routeType} · {listing.locationName}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Estimated: {listing.estimatedWeightKg.toFixed(1)} kg</span>
                      <span className="font-mono">
                        {listing.verifiedWeightKg !== null
                          ? `Simulated verified: ${listing.verifiedWeightKg.toFixed(1)} kg`
                          : listing.pickupWindow}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {listing.status === 'listed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => simulateListingStep(listing.id, 'claimed')}
                        >
                          <Truck className="size-3.5" />
                          Simulate Claim
                        </Button>
                      )}
                      {listing.status === 'claimed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => simulateListingStep(listing.id, 'collected')}
                        >
                          <PackageCheck className="size-3.5" />
                          Simulate Collect
                        </Button>
                      )}
                      {listing.status === 'collected' && (
                        <Button
                          size="sm"
                          variant="acid"
                          onClick={() => simulateListingStep(listing.id, 'recovered')}
                        >
                          <CheckCircle2 className="size-3.5" />
                          Simulate Verify Recovery
                        </Button>
                      )}
                      {listing.status === 'recovered' && (
                        <span className="font-mono text-xs text-primary">
                          Simulated recovery complete (isolated from real impact)
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* 3. Waste Operations Simulated Analytics */}
          <TabsContent value="ops" className="mt-5 flex flex-col gap-6">
            <div className="grid divide-y divide-border border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="flex flex-col gap-1 p-4">
                <span className="font-mono text-xs text-muted-foreground">Simulated Scanned</span>
                <span className="tabular-nums text-2xl font-semibold">
                  <NumberTicker value={opsAnalytics.overview.itemsScanned} />
                </span>
              </div>
              <div className="flex flex-col gap-1 p-4">
                <span className="font-mono text-xs text-muted-foreground">Contamination Rate</span>
                <span className="tabular-nums text-2xl font-semibold">
                  <NumberTicker value={opsAnalytics.contamination.ratePct} suffix="%" />
                </span>
              </div>
              <div className="flex flex-col gap-1 p-4">
                <span className="font-mono text-xs text-muted-foreground">Simulated Recovered</span>
                <span className="tabular-nums text-2xl font-semibold">
                  <NumberTicker value={opsAnalytics.overview.verifiedRecoveredCount} />
                </span>
              </div>
              <div className="flex flex-col gap-1 bg-[var(--acid-lime)]/15 p-4">
                <span className="font-mono text-xs text-[var(--acid-lime-ink)]">
                  Simulated Diverted (Not Real)
                </span>
                <span className="tabular-nums text-2xl font-semibold text-primary">
                  <NumberTicker value={opsAnalytics.overview.verifiedDivertedKg} decimals={2} suffix=" kg" />
                </span>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Material Composition (Demo)</CardTitle>
                  <CardDescription>Fictional Willowbrook campus streams</CardDescription>
                </CardHeader>
                <CardContent className="h-60 w-full min-w-0">
                  {opsAnalytics.byMaterial.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={200}>
                      <BarChart data={opsAnalytics.byMaterial} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#d7d3c7" vertical={false} />
                        <XAxis
                          dataKey="materialKey"
                          interval={0}
                          tickFormatter={(val) => String(val).replace(/_/g, ' ').slice(0, 12)}
                          tick={{ fontSize: 10, fill: '#505d54' }}
                          tickLine={false}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#505d54' }} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121b15',
                            borderColor: '#25352b',
                            borderRadius: '4px',
                            color: '#f4f2ec',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Items" radius={[2, 2, 0, 0]}>
                          {opsAnalytics.byMaterial.map((m) => (
                            <Cell key={m.materialKey} fill={MATERIAL_COLORS[m.materialKey] ?? '#0f3d24'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-muted-foreground">No material data available.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="size-4 text-amber-700" />
                    Contamination &amp; Locations (Demo)
                  </CardTitle>
                  <CardDescription>
                    Updates live when you simulate ReLoop recoveries
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-xs">
                  {opsAnalytics.locations.map((loc) => (
                    <div
                      key={loc.locationId}
                      className="flex items-center justify-between border-b border-border pb-2 last:border-b-0"
                    >
                      <div>
                        <p className="font-medium text-foreground">{loc.name}</p>
                        <p className="font-mono text-muted-foreground">{loc.buildingCode}</p>
                      </div>
                      <span className="tabular-nums font-mono text-foreground">
                        {loc.scannedCount} scanned · {loc.verifiedKg.toFixed(1)} kg
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
