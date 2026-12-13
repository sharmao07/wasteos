import Link from 'next/link';
import { ArrowRight, Recycle } from 'lucide-react';
import { Scan, Recycle as PhosphorRecycle, ChartBar } from '@phosphor-icons/react/dist/ssr';
import { LandingLifecycleDemo } from '@/components/landing-lifecycle-demo';
import { BlurFade } from '@/components/magic/blur-fade';
import { BorderBeam } from '@/components/magic/border-beam';
import { DotPattern } from '@/components/magic/dot-pattern';
import { WasteIllustration } from '@/components/magic/waste-illustration';
import { Button } from '@/components/ui/button';

const PILLARS = [
  {
    index: '01',
    title: 'AI Waste Intelligence',
    route: '/scan',
    cta: 'Open Scanner',
    Icon: Scan,
    description:
      'Multi-object vision detection extracts materials, contamination flags, and normalized bounding boxes—then hands off to your facility’s deterministic TypeScript rules engine.',
  },
  {
    index: '02',
    title: 'ReLoop Recovery',
    route: '/reloop',
    cta: 'Browse Marketplace',
    Icon: PhosphorRecycle,
    description:
      'Route reusable furniture, electronics, and clean packaging to vetted partners with atomic claim locks, pickup coordination, and mandatory evidence verification.',
  },
  {
    index: '03',
    title: 'Waste Operations',
    route: '/ops',
    cta: 'View Operations',
    Icon: ChartBar,
    description:
      'Track contamination drivers, building-level performance, and verified kilograms diverted—excluding synthetic test records and unsupported CO₂ guesses.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
            <span className="grid size-7 place-items-center rounded-sm bg-primary text-[var(--acid-lime)]">
              <Recycle className="size-4" />
            </span>
            <span className="text-base">WasteOS</span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            <Button render={<Link href="/demo" />} variant="ghost" size="sm">
              Try Demo
            </Button>
            <Button render={<Link href="/dashboard" />} variant="ghost" size="sm" className="hidden sm:inline-flex">
              Workspace
            </Button>
            <Button render={<Link href="/login" />} variant="acid" size="sm">
              Sign in
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Asymmetric Hero Band */}
        <section className="bg-editorial-grid relative overflow-hidden border-b border-border">
          <DotPattern className="opacity-45" />
          <div className="relative z-10 mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-12">
            <BlurFade>
              <div className="flex min-w-0 flex-col gap-6">
                <div className="inline-flex w-fit items-center gap-2 border border-border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground shadow-2xs">
                  <span className="size-2 bg-[var(--acid-lime)] ring-1 ring-primary/40" />
                  <span>Software-only circular waste ledger</span>
                </div>

                <h1 className="font-display text-5xl font-normal tracking-tight text-foreground sm:text-6xl sm:leading-[1.02]">
                  Identify. Decide. Recover. Measure.
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                  WasteOS pairs vision-based material detection with deterministic facility rules and an
                  auditable ReLoop recovery ledger—so organizations only count waste as diverted once
                  handover is verified.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Button render={<Link href="/demo" />} variant="acid" size="lg">
                    <span>Try WasteOS</span>
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button render={<Link href="/login" />} variant="outline" size="lg" className="bg-card">
                    Sign in to workspace
                  </Button>
                </div>
              </div>
            </BlurFade>

            <BlurFade delayMs={90}>
              <div className="relative min-w-0">
                <BorderBeam durationSec={11} />
                <LandingLifecycleDemo />
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Three Connected Systems */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                One item record across three workflows
              </h2>
              <p className="font-mono text-xs text-muted-foreground">
                RLS-isolated · Hardware-free · Evidence-verified
              </p>
            </div>
            <WasteIllustration className="hidden h-24 w-32 shrink-0 sm:block" />
          </div>

          <div className="grid divide-y divide-border border border-border bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
            {PILLARS.map((pillar, idx) => {
              const PillarIcon = pillar.Icon;
              return (
                <BlurFade key={pillar.index} delayMs={idx * 60}>
                  <div className="flex h-full flex-col justify-between gap-6 p-6 transition-colors hover:bg-[var(--surface-sunken)]/35">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-muted-foreground">{pillar.index}</span>
                        <span className="grid size-8 place-items-center rounded-sm border border-border bg-background text-primary">
                          <PillarIcon weight="duotone" className="size-4" />
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold tracking-tight text-foreground">
                        {pillar.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {pillar.description}
                      </p>
                    </div>
                    <Button
                      render={<Link href={pillar.route} />}
                      variant="outline"
                      size="sm"
                      className="w-fit"
                    >
                      {pillar.cta}
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </BlurFade>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-[var(--surface-sunken)]/50">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <span className="font-mono">WasteOS · Circular Recovery & Facility Operations</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/dashboard" className="hover:text-foreground">
              Overview
            </Link>
            <Link href="/scan" className="hover:text-foreground">
              Scanner
            </Link>
            <Link href="/reloop" className="hover:text-foreground">
              ReLoop
            </Link>
            <Link href="/ops" className="hover:text-foreground">
              Operations
            </Link>
            <Link href="/settings" className="hover:text-foreground">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
