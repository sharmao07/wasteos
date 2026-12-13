'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  Filter,
  Loader2,
  Lock,
  PackageCheck,
  Recycle,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { NumberTicker } from '@/components/magic/number-ticker';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { OpsDashboardPayload } from '@/lib/ops-service';
import type { MemberRole, Organization, RouteType, WasteCategory } from '@/lib/types';

interface OpsDashboardProps {
  authenticated: boolean;
  userId: string | null;
  userRole: MemberRole | null;
  activeOrganization: Organization | null;
  initialData: OpsDashboardPayload | null;
}

const CATEGORY_LABELS: Record<WasteCategory, string> = {
  recyclable: 'Recyclable',
  general_waste: 'General Waste',
  organic_compost: 'Organic Compost',
  e_waste: 'E-Waste',
  reusable_donatable: 'Reusable / Donatable',
  hazardous: 'Hazardous',
  uncertain: 'Uncertain',
};

const ROUTE_LABELS: Record<RouteType, string> = {
  reuse: 'Reuse',
  repair: 'Repair',
  donate: 'Donation',
  resale: 'Resale',
  recycle: 'Recycling',
};

const ROLE_LABELS: Record<MemberRole, string> = {
  student: 'Student / Resident',
  partner: 'Recovery Partner',
  org_admin: 'Org Admin',
  platform_admin: 'Platform Admin',
};

const MATERIAL_COLORS: Record<string, string> = {
  pet_plastic: '#2c5e73',
  pla_bioplastic: '#52796f',
  cardboard_paper: '#8a5a2b',
  lithium_electronics: '#b45309',
  organic_food: '#2e6f40',
  glass: '#0f766e',
  aluminum_can: '#475569',
  furniture_wood: '#6b4423',
  textile_clothing: '#7c5295',
  unknown: '#64748b',
};

function formatKg(kg: number): string {
  return `${kg.toFixed(2)} kg`;
}

export function OpsDashboard({
  authenticated,
  userId,
  userRole,
  activeOrganization,
  initialData,
}: OpsDashboardProps) {
  const [data, setData] = useState<OpsDashboardPayload | null>(initialData);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin: organization settings form state
  const [orgName, setOrgName] = useState(activeOrganization?.name ?? '');
  const [orgRegion, setOrgRegion] = useState(activeOrganization?.region ?? '');
  const [industrialComposting, setIndustrialComposting] = useState(
    activeOrganization?.industrialComposting ?? false
  );
  const [strictContamination, setStrictContamination] = useState(
    activeOrganization?.strictContamination ?? true
  );
  const [savingOrg, setSavingOrg] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);

  if (!authenticated || !activeOrganization) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              Waste Operations Console
            </h1>
            <Badge variant="secondary">Phase 4</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Facility waste analytics, contamination monitoring, collection progress, and administration.
          </p>
        </div>

        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Sign in required</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Sign in with an organization account to view facility operations, verified recovery metrics, and CSV audit exports.
            </span>
            <Button size="sm" render={<Link href="/login" />}>
              Sign in to Workspace
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const analytics = data?.analytics;
  const members = data?.members ?? [];
  const isAdmin = data?.isAdmin ?? false;

  async function refreshDashboard(nextFrom = fromDate, nextTo = toDate) {
    if (!activeOrganization) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const params = new URLSearchParams({ orgId: activeOrganization.id });
      if (nextFrom) params.set('from', nextFrom);
      if (nextTo) params.set('to', nextTo);

      const res = await fetch(`/api/ops?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'Unable to refresh operations metrics');
      }
      setData({
        analytics: json.analytics,
        items: json.items,
        members: json.members,
        isAdmin: json.isAdmin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh operations metrics');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveOrganization(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrganization) return;
    setSavingOrg(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/ops/organization', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: activeOrganization.id,
          name: orgName,
          region: orgRegion,
          industrialComposting,
          strictContamination,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'Failed to update organization settings');
      }
      setNotice('Organization facility rules and profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update organization settings');
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleRoleChange(membershipId: string, newRole: MemberRole, isActive: boolean) {
    if (!activeOrganization) return;
    setUpdatingMemberId(membershipId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/ops/members/${membershipId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: activeOrganization.id,
          role: newRole,
          isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'Failed to update member permissions');
      }
      await refreshDashboard();
      setNotice('Member role updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member permissions');
    } finally {
      setUpdatingMemberId(null);
    }
  }

  const exportParams = new URLSearchParams({ orgId: activeOrganization.id });
  if (fromDate) exportParams.set('from', fromDate);
  if (toDate) exportParams.set('to', toDate);
  const exportHref = `/api/ops/export?${exportParams.toString()}`;

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Reports Toolbar */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              Waste Operations Console
            </h1>
            <Badge variant="lime" className="font-mono">{activeOrganization.name}</Badge>
            {userRole && <Badge variant="outline" className="font-mono">{ROLE_LABELS[userRole]}</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            Organization-isolated analytics. Only verified recovery events with recorded kilograms count toward diversion totals.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ops-from-date" className="text-xs">
              From
            </Label>
            <Input
              id="ops-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 w-36"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ops-to-date" className="text-xs">
              To
            </Label>
            <Input
              id="ops-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 w-36"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refreshDashboard(fromDate, toDate)}
            disabled={loading}
            className="h-9"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Filter className="size-4" />}
            Apply
          </Button>
          {(fromDate || toDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromDate('');
                setToDate('');
                refreshDashboard('', '');
              }}
              disabled={loading}
              className="h-9"
            >
              Reset
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => refreshDashboard()} disabled={loading} className="h-9">
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            render={<a href={exportHref} download rel="noopener noreferrer" aria-label="Export operations CSV report" />}
            variant="acid"
            size="sm"
            className="h-9"
          >
            <Download className="size-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Operation Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert>
          <CheckCircle2 className="size-4" />
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {analytics && analytics.overview.excludedTestItems > 0 && (
        <Alert>
          <ShieldAlert className="size-4" />
          <AlertTitle>Test Records Excluded</AlertTitle>
          <AlertDescription>
            {analytics.overview.excludedTestItems} demo/test item(s) are excluded from genuine environmental impact metrics and recovery totals.
          </AlertDescription>
        </Alert>
      )}

      {/* 1. Overview KPIs */}
      {analytics && (
        <div className="grid divide-y divide-border border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Items Scanned</span>
            <span className="tabular-nums text-2xl font-semibold text-foreground">
              <NumberTicker value={analytics.overview.itemsScanned} />
            </span>
            <span className="text-[11px] text-muted-foreground">Production records</span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">ReLoop Routed</span>
            <span className="tabular-nums text-2xl font-semibold text-foreground">
              <NumberTicker value={analytics.overview.reloopRouted} />
            </span>
            <span className="text-[11px] text-muted-foreground">Active &amp; completed</span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Pending Handover</span>
            <span className="tabular-nums text-2xl font-semibold text-foreground">
              <NumberTicker value={analytics.overview.pendingCount} />
            </span>
            <span className="text-[11px] text-muted-foreground">Listed or claimed</span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Collected</span>
            <span className="tabular-nums text-2xl font-semibold text-foreground">
              <NumberTicker value={analytics.overview.collectedCount} />
            </span>
            <span className="text-[11px] text-muted-foreground">Awaiting weight</span>
          </div>

          <div className="flex flex-col justify-between gap-2 p-4">
            <span className="font-mono text-xs text-muted-foreground">Verified Recovered</span>
            <span className="tabular-nums text-2xl font-semibold text-foreground">
              <NumberTicker value={analytics.overview.verifiedRecoveredCount} />
            </span>
            <span className="text-[11px] text-muted-foreground">Evidence verified</span>
          </div>

          <div className="flex flex-col justify-between gap-2 bg-[var(--acid-lime)]/15 p-4">
            <span className="font-mono text-xs text-[var(--acid-lime-ink)]">Verified Diverted</span>
            <span className="tabular-nums text-2xl font-semibold text-primary">
              <NumberTicker value={analytics.overview.verifiedDivertedKg} decimals={2} suffix=" kg" />
            </span>
            <span className="text-[11px] text-muted-foreground">Recorded kg only</span>
          </div>
        </div>
      )}

      {/* Diversion Funnel Visual Strip */}
      {analytics && analytics.overview.itemsScanned > 0 && (
        <div className="rounded-md border border-border bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Circularity Conversion Funnel
            </span>
            <span className="font-mono text-xs text-primary tabular-nums">
              {Math.round(
                (analytics.overview.verifiedRecoveredCount / analytics.overview.itemsScanned) * 100
              )}
              % end-to-end verified
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: 'Scanned', value: analytics.overview.itemsScanned, color: 'bg-[#2c5e73]' },
              { label: 'ReLoop Routed', value: analytics.overview.reloopRouted, color: 'bg-[#8a5a2b]' },
              { label: 'Collected', value: analytics.overview.collectedCount, color: 'bg-primary' },
              {
                label: 'Verified Recovered',
                value: analytics.overview.verifiedRecoveredCount,
                color: 'bg-[var(--acid-lime)]',
              },
            ].map((stage) => {
              const pct = Math.min(
                100,
                Math.round((stage.value / Math.max(1, analytics.overview.itemsScanned)) * 100)
              );
              return (
                <div key={stage.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{stage.label}</span>
                    <span className="font-mono font-medium text-foreground tabular-nums">
                      {stage.value} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${stage.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Tabs */}
      <Tabs defaultValue="analytics" className="w-full">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="analytics">
            <BarChart3 className="size-4" />
            Waste & Recovery
          </TabsTrigger>
          <TabsTrigger value="contamination">
            <AlertTriangle className="size-4" />
            Contamination
          </TabsTrigger>
          <TabsTrigger value="collections">
            <PackageCheck className="size-4" />
            Collections
          </TabsTrigger>
          <TabsTrigger value="locations">
            <Building2 className="size-4" />
            Locations
          </TabsTrigger>
          <TabsTrigger value="admin">
            <Users className="size-4" />
            Administration
          </TabsTrigger>
        </TabsList>

        {/* 2. Waste Analytics + 5. Recovery Analytics */}
        <TabsContent value="analytics" className="mt-4 flex flex-col gap-6">
          {!analytics || analytics.overview.itemsScanned === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>No scanned items in selected range</CardTitle>
                <CardDescription>
                  Scan items in the Waste Scanner or widen the date filter to view material and recovery breakdowns.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Breakdown by Material */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Material Composition</CardTitle>
                    <CardDescription>Detected material streams and verified recovered kg</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="h-56 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={200}>
                        <BarChart
                          data={analytics.byMaterial}
                          margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#d7d3c7" vertical={false} />
                          <XAxis
                            dataKey="materialKey"
                            interval={0}
                            tickFormatter={(val) => String(val).replace(/_/g, ' ').slice(0, 12)}
                            tick={{ fontSize: 10, fill: '#505d54' }}
                            tickLine={false}
                            axisLine={{ stroke: '#d7d3c7' }}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#505d54' }}
                            tickLine={false}
                            axisLine={false}
                          />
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
                            {analytics.byMaterial.map((m) => (
                              <Cell
                                key={m.materialKey}
                                fill={MATERIAL_COLORS[m.materialKey] ?? '#0f3d24'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid gap-1.5 border-t border-border pt-3 text-xs">
                      {analytics.byMaterial.map((m) => (
                        <div key={m.materialKey} className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-mono text-foreground">
                            <span
                              className="size-2.5 rounded-xs"
                              style={{ backgroundColor: MATERIAL_COLORS[m.materialKey] ?? '#0f3d24' }}
                            />
                            {m.materialKey}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {m.count} item(s) · {formatKg(m.verifiedKg)} verified
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Breakdown by Recovery Route */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Recycle className="size-4 text-primary" />
                      Verified Kilograms by Recovery Route
                    </CardTitle>
                    <CardDescription>
                      Strictly counts verified recovery events with recorded kilograms
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="h-56 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={200}>
                        <BarChart
                          data={analytics.recoveryByRoute.map((r) => ({
                            ...r,
                            label: ROUTE_LABELS[r.routeType],
                          }))}
                          margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#d7d3c7" vertical={false} />
                          <XAxis
                            dataKey="label"
                            interval={0}
                            tick={{ fontSize: 10, fill: '#505d54' }}
                            tickLine={false}
                            axisLine={{ stroke: '#d7d3c7' }}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#505d54' }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#121b15',
                              borderColor: '#25352b',
                              borderRadius: '4px',
                              color: '#f4f2ec',
                              fontSize: '12px',
                            }}
                          />
                          <Bar
                            dataKey="verifiedKg"
                            name="Verified kg"
                            fill="#0f3d24"
                            radius={[2, 2, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid gap-1.5 border-t border-border pt-3 text-xs">
                      {analytics.recoveryByRoute.map((r) => (
                        <div key={r.routeType} className="flex items-center justify-between">
                          <span className="font-medium text-foreground">
                            {ROUTE_LABELS[r.routeType]}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {r.count} recovered · {formatKg(r.verifiedKg)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Breakdown by Category & Time Period */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Breakdown by Category</CardTitle>
                    <CardDescription>Facility rules engine classification</CardDescription>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Category</TableHead>
                          <TableHead className="text-right">Items</TableHead>
                          <TableHead className="text-right">Verified Kg</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analytics.byCategory.map((c) => (
                          <TableRow key={c.category}>
                            <TableCell className="font-medium">
                              {CATEGORY_LABELS[c.category] ?? c.category}
                            </TableCell>
                            <TableCell className="text-right">{c.count}</TableCell>
                            <TableCell className="text-right">{formatKg(c.verifiedKg)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Daily Activity Trend</CardTitle>
                    <CardDescription>Items scanned and verified recoveries by date (UTC)</CardDescription>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Scanned</TableHead>
                          <TableHead className="text-right">Recovered</TableHead>
                          <TableHead className="text-right">Verified Kg</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analytics.byDate.map((d) => (
                          <TableRow key={d.date}>
                            <TableCell className="font-mono text-xs">{d.date}</TableCell>
                            <TableCell className="text-right">{d.scanned}</TableCell>
                            <TableCell className="text-right">{d.verifiedRecovered}</TableCell>
                            <TableCell className="text-right">{formatKg(d.verifiedKg)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* 3. Contamination */}
        <TabsContent value="contamination" className="mt-4 flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Contamination Rate</CardDescription>
                <CardTitle className="text-2xl">
                  {analytics ? `${analytics.contamination.ratePct}%` : '0%'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {analytics?.contamination.contaminatedCount ?? 0} of{' '}
                {analytics?.overview.itemsScanned ?? 0} scanned items flagged
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Top Contamination Reasons</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {analytics && analytics.contamination.reasons.length > 0 ? (
                  analytics.contamination.reasons.map((r) => (
                    <Badge key={r.reason} variant="outline">
                      {r.reason} ({r.count})
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">
                    No contamination flags recorded in this period.
                  </span>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Affected Items</CardTitle>
              <CardDescription>Items with contamination flags requiring sorting or review</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {analytics && analytics.contamination.affectedItems.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Flags</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.contamination.affectedItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.title}</TableCell>
                        <TableCell>{item.locationName}</TableCell>
                        <TableCell>{CATEGORY_LABELS[item.finalCategory]}</TableCell>
                        <TableCell className="flex flex-wrap gap-1">
                          {item.flags.map((flag) => (
                            <Badge key={flag} variant="destructive">
                              {flag}
                            </Badge>
                          ))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No contaminated items found in the selected date range.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Collections */}
        <TabsContent value="collections" className="mt-4 flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Open Listings</CardDescription>
                <CardTitle className="text-2xl">{analytics?.collections.openListings ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Available in ReLoop marketplace
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Claimed</CardDescription>
                <CardTitle className="text-2xl">{analytics?.collections.claimedListings ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Reserved by recovery partners
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Collected</CardDescription>
                <CardTitle className="text-2xl">{analytics?.collections.collectedListings ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Picked up, pending weight verification
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Completed Recoveries</CardDescription>
                <CardTitle className="text-2xl">{analytics?.collections.recoveredListings ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Verified with recorded kilograms
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 6. Locations */}
        <TabsContent value="locations" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Facility & Bin-Level Performance</CardTitle>
              <CardDescription>
                Activity grouped by facility drop-off location within {activeOrganization.name}
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {analytics && analytics.locations.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Location</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Scanned</TableHead>
                      <TableHead className="text-right">Contaminated</TableHead>
                      <TableHead className="text-right">Routed</TableHead>
                      <TableHead className="text-right">Recovered</TableHead>
                      <TableHead className="text-right">Verified Kg</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.locations.map((loc) => (
                      <TableRow key={loc.locationId}>
                        <TableCell className="font-medium">{loc.name}</TableCell>
                        <TableCell className="font-mono text-xs">{loc.buildingCode}</TableCell>
                        <TableCell className="text-right">{loc.scannedCount}</TableCell>
                        <TableCell className="text-right">{loc.contaminatedCount}</TableCell>
                        <TableCell className="text-right">{loc.routedCount}</TableCell>
                        <TableCell className="text-right">{loc.verifiedRecoveredCount}</TableCell>
                        <TableCell className="text-right">{formatKg(loc.verifiedKg)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No facility locations configured for this organization.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 8. Administration */}
        <TabsContent value="admin" className="mt-4 flex flex-col gap-6">
          {!isAdmin ? (
            <Alert>
              <Lock className="size-4" />
              <AlertTitle>Administrator Access Required</AlertTitle>
              <AlertDescription>
                Only organization administrators can manage member roles or modify facility settings.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Facility Settings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Facility Settings</CardTitle>
                  <CardDescription>
                    Configure organization profile and deterministic rule flags
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveOrganization} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="org-name-input">Organization Name</Label>
                      <Input
                        id="org-name-input"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="org-region-input">Region</Label>
                      <Input
                        id="org-region-input"
                        value={orgRegion}
                        onChange={(e) => setOrgRegion(e.target.value)}
                        required
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={industrialComposting}
                        onChange={(e) => setIndustrialComposting(e.target.checked)}
                        className="size-4 rounded border-input"
                      />
                      Industrial Composting Supported
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={strictContamination}
                        onChange={(e) => setStrictContamination(e.target.checked)}
                        className="size-4 rounded border-input"
                      />
                      Strict Contamination Rejection
                    </label>
                    <Button type="submit" disabled={savingOrg} className="w-fit">
                      {savingOrg && <Loader2 className="size-4 animate-spin" />}
                      Save Settings
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Members & Roles */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Organization Members</CardTitle>
                  <CardDescription>
                    Manage member roles and active workspace access
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  {members.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No members found.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Member</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {members.map((m) => {
                          const isSelf = m.userId === userId;
                          return (
                            <TableRow key={m.membershipId}>
                              <TableCell>
                                <div className="flex flex-col">
                                  <span className="font-medium">{m.displayName}</span>
                                  <span className="text-xs text-muted-foreground">{m.email}</span>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Select
                                  value={m.role}
                                  disabled={isSelf || updatingMemberId === m.membershipId || m.role === 'platform_admin'}
                                  onValueChange={(val) => {
                                    if (val) {
                                      handleRoleChange(m.membershipId, val as MemberRole, m.isActive);
                                    }
                                  }}
                                >
                                  <SelectTrigger className="h-8 w-40">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="student">Student / Resident</SelectItem>
                                    <SelectItem value="partner">Recovery Partner</SelectItem>
                                    <SelectItem value="org_admin">Org Admin</SelectItem>
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant={m.isActive ? 'outline' : 'secondary'}
                                  size="sm"
                                  disabled={isSelf || updatingMemberId === m.membershipId}
                                  onClick={() =>
                                    handleRoleChange(m.membershipId, m.role, !m.isActive)
                                  }
                                >
                                  {m.isActive ? 'Active' : 'Inactive'}
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
