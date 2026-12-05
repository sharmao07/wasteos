import Link from 'next/link';
import { ArrowRight, BarChart3, BookCheck, Lock, Recycle, ScanLine, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

const PILLARS = [
  {
    title: 'AI Waste Intelligence',
    phase: 'Phase 2',
    icon: ScanLine,
    description:
      'Identify items and materials from photos, check local facility rules, flag contamination, and ask for review when confidence is low.',
  },
  {
    title: 'ReLoop Recovery',
    phase: 'Phase 3',
    icon: Recycle,
    description:
      'Prioritize reuse, repair, donation, and certified e-waste recovery over disposal with partner claiming and handover trails.',
  },
  {
    title: 'Waste Operations',
    phase: 'Phase 4',
    icon: BarChart3,
    description:
      'Give campuses, apartment communities, and businesses building-level contamination insights and verified diversion reporting.',
  },
];

const LIFECYCLE_STEPS = ['scanned', 'listed', 'claimed', 'collected', 'recovered'];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Public Top Navigation */}
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
            <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
              <Recycle className="size-4" />
            </span>
            <span>WasteOS</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Button render={<Link href="/dashboard" />} variant="ghost" size="sm">
              Workspace
            </Button>
            <Button render={<Link href="/login" />} size="sm">
              Sign in
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero */}
        <section className="flex flex-col gap-5 rounded-xl border bg-card p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Software-only waste operating system</Badge>
            <Badge variant="outline">Phase 0 and Phase 1 Foundation</Badge>
          </div>

          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
            Identify. Decide. Recover. Measure.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            WasteOS connects material identification, local disposal rules, circular reuse and e-waste
            recovery, and facility waste operations on one shared audit ledger—so organizations only
            count waste as recovered once handover is verified.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button render={<Link href="/login" />} size="lg">
              <span>Sign in to workspace</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button render={<Link href="/dashboard" />} variant="outline" size="lg">
              Open Overview
            </Button>
          </div>
        </section>

        {/* Three Connected Experiences */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Three connected experiences on one item record
            </h2>
            <p className="text-sm text-muted-foreground">
              Built for campuses, apartment communities, offices, and recovery operators without hardware dependencies.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.title}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid size-8 place-items-center rounded-md bg-secondary text-primary">
                        <Icon className="size-4" />
                      </span>
                      <Badge variant="outline">{pillar.phase}</Badge>
                    </div>
                    <CardTitle className="pt-2 text-base">{pillar.title}</CardTitle>
                    <CardDescription>{pillar.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        <Separator />

        {/* Lifecycle & Security Architecture Summary */}
        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookCheck className="size-4 text-primary" />
                <span>Verified Recovery Lifecycle</span>
              </CardTitle>
              <CardDescription>
                Append-only status events track every transition rather than counting recommendations as proof.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              {LIFECYCLE_STEPS.map((step, index) => (
                <div key={step} className="flex items-center gap-2">
                  <Badge variant={step === 'recovered' ? 'default' : 'secondary'} className="font-mono text-xs">
                    {step}
                  </Badge>
                  {index < LIFECYCLE_STEPS.length - 1 && (
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="size-4 text-primary" />
                <span>Multi-Tenant Security & RLS</span>
              </CardTitle>
              <CardDescription>
                Supabase Row Level Security isolates organization records and blocks self-promotion to admin roles.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary" />
              <span>8 core PostgreSQL tables with immutable status audit events.</span>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
