import { Suspense } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Building2,
  KeyRound,
  MapPin,
  Recycle,
  ScanLine,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { getWorkspaceContext } from '@/lib/auth';
import { getIntegrationStatus } from '@/lib/env';

async function DashboardContent() {
  const [ctx, status] = await Promise.all([getWorkspaceContext(), Promise.resolve(getIntegrationStatus())]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Workspace Overview
          </h1>
          <Badge variant="secondary">Phase 0 &amp; 1 Foundation</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Authenticated session status, organization membership, and Phase 2–4 workspace readiness.
        </p>
      </div>

      {!ctx.configured && (
        <Alert>
          <KeyRound className="size-4" />
          <AlertTitle>Supabase configuration pending</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed">
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> in <code>.env.local</code>, then apply{' '}
            <code>supabase/migrations/202612070001_wasteos_core.sql</code> to activate live auth and
            organization data.
          </AlertDescription>
        </Alert>
      )}

      {ctx.configured && !ctx.authenticated && (
        <Alert>
          <ShieldCheck className="size-4" />
          <AlertTitle>Sign in required for workspace records</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>
              You are viewing the unauthenticated workspace shell. Sign in on <code>/login</code> to load
              your organization memberships and locations.
            </span>
            <Button render={<Link href="/login" />} size="sm">
              Go to Sign in
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Real Environment & Auth Status Cards */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Account &amp; Role</CardDescription>
            <CardTitle className="text-base">
              {ctx.authenticated && ctx.profile ? ctx.profile.displayName : 'Not signed in'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={ctx.authenticated ? 'default' : 'outline'}>
              {ctx.authenticated ? 'Verified Session' : 'Anonymous'}
            </Badge>
            {ctx.activeMembership && (
              <Badge variant="secondary" className="font-mono">
                {ctx.activeMembership.role}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Active Organization</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary" />
              <span>{ctx.activeOrganization?.name ?? 'None assigned'}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {ctx.activeOrganization
              ? `Region: ${ctx.activeOrganization.region} | Type: ${ctx.activeOrganization.orgType}`
              : 'Memberships determine which buildings and waste records are visible under RLS.'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Facility Locations</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="size-4 text-primary" />
              <span className="tabular-nums">{ctx.locations.length}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {status.supabasePublicConfigured
              ? 'Scoped dynamically by active organization RLS policy.'
              : 'Awaiting live Supabase connection.'}
          </CardContent>
        </Card>
      </section>

      {/* Module Directory */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <ScanLine className="size-4 text-primary" />
                <span>AI Waste Intelligence</span>
              </CardTitle>
              <Badge variant="outline">Phase 2 Placeholder</Badge>
            </div>
            <CardDescription>
              Photo upload, Gemini Vision structured identification, and deterministic local rules.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button render={<Link href="/scan" />} variant="outline" size="sm" className="w-full justify-between">
              <span>Open /scan</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Recycle className="size-4 text-primary" />
                <span>ReLoop Recovery Market</span>
              </CardTitle>
              <Badge variant="outline">Phase 3 Placeholder</Badge>
            </div>
            <CardDescription>
              Reuse, repair, donate, and e-waste partner pickup workflows backed by immutable status events.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button render={<Link href="/reloop" />} variant="outline" size="sm" className="w-full justify-between">
              <span>Open /reloop</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="size-4 text-primary" />
                <span>Waste Operations</span>
              </CardTitle>
              <Badge variant="outline">Phase 4 Placeholder</Badge>
            </div>
            <CardDescription>
              Building-level contamination tracking, partner scheduling, and computed recovery metrics.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button render={<Link href="/ops" />} variant="outline" size="sm" className="w-full justify-between">
              <span>Open /ops</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings className="size-4 text-primary" />
                <span>Account &amp; Organization Settings</span>
              </CardTitle>
              <Badge variant="secondary">Phase 1 Active</Badge>
            </div>
            <CardDescription>
              Manage profile display name, verify active organization roles, and add facility locations.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button render={<Link href="/settings" />} variant="outline" size="sm" className="w-full justify-between">
              <span>Open /settings</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
          </CardFooter>
        </Card>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<div className="h-48 rounded-lg border bg-card" />}>
        <DashboardContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
