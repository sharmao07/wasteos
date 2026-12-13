import Link from 'next/link';
import { ArrowRight, Recycle } from 'lucide-react';
import {
  ChartBar,
  CheckCircle,
  LockKey,
  Recycle as PhosphorRecycle,
  Scan,
  Scales,
  ShieldCheck,
} from '@phosphor-icons/react/dist/ssr';
import { LandingLifecycleDemo } from '@/components/landing-lifecycle-demo';
import { BlurFade } from '@/components/magic/blur-fade';
import { BorderBeam } from '@/components/magic/border-beam';
import { DotPattern } from '@/components/magic/dot-pattern';
import { Marquee } from '@/components/magic/marquee';
import { WasteIllustration } from '@/components/magic/waste-illustration';
import { Button } from '@/components/ui/button';

const STREAM_CHIPS = [
  { label: 'PET #1 Clear Bottle', rule: 'Recyclable · Clean', dot: 'bg-[#2c5e73]', conf: '0.94' },
  { label: '18650 Li-ion Battery', rule: 'E-Waste Safety Lock', dot: 'bg-[#991b1b]', conf: '0.91' },
  { label: 'Corrugated Kraft Box', rule: 'Flatten & Bale', dot: 'bg-[#8a5a2b]', conf: '0.89' },
  { label: 'PLA Compostable Cup', rule: 'Campus Compost Only', dot: 'bg-[#2e6f40]', conf: '0.84' },
  { label: 'Solid Oak Task Desk', rule: 'ReLoop Reuse Route', dot: 'bg-[var(--acid-lime)]', conf: '0.96' },
  { label: 'Food-Soiled Clamshell', rule: 'Rinse Clarification', dot: 'bg-[#b45309]', conf: '0.73' },
  { label: '6061 Aluminum Can', rule: 'Accepted · Single Stream', dot: 'bg-[#475569]', conf: '0.97' },
];

const PILLARS = [
  {
    index: '01',
    title: 'AI Waste Intelligence',
    route: '/scan',
    cta: 'Open Scanner',
    Icon: Scan,
    accent: 'border-t-[#2c5e73]',
    description:
      'Multi-object vision detection extracts materials, contamination flags, and normalized bounding boxes—then hands off to your facility’s deterministic TypeScript rules engine.',
  },
  {
    index: '02',
    title: 'ReLoop Recovery',
    route: '/reloop',
    cta: 'Browse Marketplace',
    Icon: PhosphorRecycle,
    accent: 'border-t-[var(--primary)]',
    description:
      'Route reusable furniture, electronics, and clean packaging to vetted partners with atomic claim locks, pickup coordination, and mandatory evidence verification.',
  },
  {
    index: '03',
    title: 'Waste Operations',
    route: '/ops',
    cta: 'View Operations',
    Icon: ChartBar,
    accent: 'border-t-[#8a5a2b]',
    description:
      'Track contamination drivers, building-level performance, and verified kilograms diverted—excluding synthetic test records and unsupported CO₂ guesses.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Editorial Glass Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
            <span className="grid size-8 place-items-center rounded-md bg-primary text-[var(--acid-lime)] shadow-xs transition-transform duration-150 group-hover:scale-105">
              <Recycle className="size-4" />
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-base">WasteOS</span>
              <span className="hidden rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground sm:inline-block">
                CIRCULAR LEDGER
              </span>
            </div>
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
        {/* Asymmetric Editorial Hero */}
        <section className="bg-editorial-grid relative overflow-hidden border-b border-border">
          <DotPattern className="opacity-50" />
          <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center lg:gap-12">
            <BlurFade>
              <div className="flex min-w-0 flex-col gap-6">
                <div className="inline-flex w-fit items-center gap-2 rounded-md border border-border bg-card/95 px-3 py-1.5 font-mono text-xs text-muted-foreground shadow-xs">
                  <span className="size-2 rounded-full bg-[var(--acid-lime)] ring-2 ring-primary/30" />
                  <span>Software-only circular waste ledger · Zero hardware</span>
                </div>

                <h1 className="font-display text-5xl font-normal tracking-tight text-foreground sm:text-6xl lg:text-[4rem] lg:leading-[0.98]">
                  Identify. Decide.{' '}
                  <span className="relative inline-block italic text-primary">
                    Recover.
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-1 -z-10 h-2.5 bg-[var(--acid-lime)]/65"
                    />
                  </span>{' '}
                  Measure.
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                  WasteOS pairs multi-object vision detection with deterministic facility rules and
                  an auditable ReLoop recovery ledger—so organizations only count waste as diverted
                  once physical handover is verified.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Button render={<Link href="/demo" />} variant="acid" size="lg" className="shadow-sm">
                    <span>Try WasteOS</span>
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button render={<Link href="/login" />} variant="outline" size="lg" className="bg-card shadow-xs">
                    Sign in to workspace
                  </Button>
                </div>

                {/* Micro System Spec Strip */}
                <div className="grid grid-cols-3 divide-x divide-border rounded-md border border-border bg-card/90 shadow-xs">
                  <div className="px-3.5 py-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Confidence Gate
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      0.70 min
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Recovery Routes
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      5 verified
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Isolation
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-primary">
                      PostgreSQL RLS
                    </div>
                  </div>
                </div>
              </div>
            </BlurFade>

            <BlurFade delayMs={90}>
              <div className="relative min-w-0 rounded-md shadow-[0_20px_50px_-18px_rgba(15,61,36,0.22)]">
                <BorderBeam durationSec={11} />
                <LandingLifecycleDemo />
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Live Material Stream Marquee */}
        <section className="border-b border-border bg-[var(--surface-sunken)]/55 py-3.5">
          <Marquee>
            {STREAM_CHIPS.map((chip) => (
              <div
                key={chip.label}
                className="flex items-center gap-2.5 rounded-md border border-border bg-card px-3 py-1.5 shadow-2xs"
              >
                <span className={`size-2 rounded-full ${chip.dot}`} />
                <span className="text-xs font-medium text-foreground">{chip.label}</span>
                <span className="font-mono text-[11px] text-muted-foreground">· {chip.rule}</span>
                <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-secondary-foreground tabular-nums">
                  {chip.conf}
                </span>
              </div>
            ))}
          </Marquee>
        </section>

        {/* Bento Architecture Showcase */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-primary">
                Platform Architecture
              </span>
              <h2 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                Built for physical accountability
              </h2>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              AI proposes what is in the frame. Your organization&apos;s deterministic rules and
              append-only recovery ledger decide everything else.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-6">
            {/* Bento 1: Dark Vision Studio Preview (4 cols) */}
            <BlurFade className="lg:col-span-4">
              <div className="bg-obsidian-studio relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-md border border-[#25352b] p-6 text-[#f4f2ec] shadow-md">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex w-fit items-center gap-1.5 rounded border border-[#2d4234] bg-[#132219] px-2 py-0.5 font-mono text-[11px] text-[var(--acid-lime)]">
                      <Scan weight="duotone" className="size-3.5" />
                      VISION STUDIO · [0..1000] NORMALIZED
                    </span>
                    <h3 className="font-display text-2xl font-normal text-[#f4f2ec]">
                      Multi-object bounding boxes, zero guesswork
                    </h3>
                  </div>
                  <span className="rounded bg-[#1a2c21] px-2 py-1 font-mono text-[11px] text-[#b5c2b9]">
                    Gemini Vision
                  </span>
                </div>

                {/* Miniature Optical Reticle Frame */}
                <div className="relative rounded border border-[#283b2f] bg-[#09120d]/90 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="relative rounded border-2 border-[var(--acid-lime)] bg-[#13261b]/70 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-xs bg-[var(--acid-lime)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#11240a]">
                          #1 PET Bottle · 94%
                        </span>
                        <CheckCircle weight="fill" className="size-4 text-[var(--acid-lime)]" />
                      </div>
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#24372b]">
                        <div className="h-full w-[94%] rounded-full bg-[var(--acid-lime)]" />
                      </div>
                      <p className="mt-2 font-mono text-[11px] text-[#c5d1c8]">
                        box_2d: [180, 140, 820, 410]
                      </p>
                    </div>

                    <div className="relative rounded border-2 border-[#f59e0b]/80 bg-[#261d10]/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-xs bg-[#f59e0b] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1c1306]">
                          #2 Clamshell · 73%
                        </span>
                        <ShieldCheck weight="duotone" className="size-4 text-[#fbbf24]" />
                      </div>
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#382b18]">
                        <div className="h-full w-[73%] rounded-full bg-[#f59e0b]" />
                      </div>
                      <p className="mt-2 font-mono text-[11px] text-[#e5d2b5]">
                        clarify: Rinse residue check
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </BlurFade>

            {/* Bento 2: Deterministic Rules Matrix (2 cols) */}
            <BlurFade delayMs={60} className="lg:col-span-2">
              <div className="flex h-full flex-col justify-between gap-5 rounded-md border border-border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Deterministic Rules
                  </span>
                  <h3 className="font-display text-2xl font-normal text-foreground">
                    Same material, facility-specific truth
                  </h3>
                </div>

                <div className="flex flex-col gap-2.5 font-mono text-xs">
                  <div className="rounded border border-border bg-background p-3">
                    <div className="text-[10px] uppercase text-muted-foreground">Input Item</div>
                    <div className="mt-0.5 font-semibold text-foreground">Compostable PLA Cup</div>
                  </div>
                  <div className="flex items-center justify-between rounded border border-primary/25 bg-accent/60 px-3 py-2">
                    <span className="text-foreground">Campus Facility</span>
                    <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                      COMPOST ✓
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-border bg-muted/60 px-3 py-2">
                    <span className="text-muted-foreground">Apartment Drop</span>
                    <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] text-destructive">
                      REJECTED ✕
                    </span>
                  </div>
                </div>
              </div>
            </BlurFade>

            {/* Bento 3: ReLoop Atomic Claim Lock (2 cols) */}
            <BlurFade delayMs={90} className="lg:col-span-2">
              <div className="flex h-full flex-col justify-between gap-5 rounded-md border border-border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-1.5">
                  <span className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
                    <LockKey weight="duotone" className="size-3.5" />
                    Atomic Claim Lock
                  </span>
                  <h3 className="font-display text-2xl font-normal text-foreground">
                    Zero double-claimed pickups
                  </h3>
                </div>

                <div className="flex flex-col gap-2">
                  {[
                    { step: '01 Listed', desc: 'Facility publishes eligible item', active: false },
                    { step: '02 Claimed', desc: 'PostgreSQL lock assigns 1 partner', active: true },
                    { step: '03 Collected', desc: 'Handover timestamp recorded', active: false },
                    { step: '04 Recovered', desc: 'Photo + weighed kg verified', active: false },
                  ].map((row) => (
                    <div
                      key={row.step}
                      className={`flex items-center justify-between rounded border px-3 py-2 text-xs ${
                        row.active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground'
                      }`}
                    >
                      <span className="font-mono font-medium">{row.step}</span>
                      <span className={row.active ? 'text-[var(--acid-lime)]' : 'text-muted-foreground'}>
                        {row.desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </BlurFade>

            {/* Bento 4: Verified Kg Impact Ledger (4 cols) */}
            <BlurFade delayMs={120} className="lg:col-span-4">
              <div className="flex h-full flex-col justify-between gap-6 rounded-md border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <span className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    <Scales weight="duotone" className="size-3.5 text-primary" />
                    Verified Diversion Ledger
                  </span>
                  <h3 className="font-display text-2xl font-normal text-foreground sm:text-3xl">
                    Only weighed handovers count toward impact
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Append-only <code>status_events</code> and test-record isolation ensure synthetic
                    demos never inflate genuine kilograms recovered.
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="rounded border border-border bg-[var(--acid-lime)]/30 px-2 py-1 text-[var(--acid-lime-ink)]">
                      verified_weight_kg &gt; 0
                    </span>
                    <span className="rounded border border-border bg-background px-2 py-1 text-muted-foreground">
                      is_test = false
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-2 rounded-md border border-border bg-[var(--surface-sunken)]/55 p-4">
                  <WasteIllustration className="h-28 w-36" />
                  <span className="font-mono text-[10px] text-muted-foreground">
                    v_org_impact_summary
                  </span>
                </div>
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Three Connected Systems */}
        <section className="border-t border-border bg-[var(--surface-sunken)]/35">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="mb-8 flex flex-col justify-between gap-2 border-b border-border pb-4 sm:flex-row sm:items-end">
              <h2 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                One item record across three workflows
              </h2>
              <p className="font-mono text-xs text-muted-foreground">
                RLS-isolated · Hardware-free · Evidence-verified
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {PILLARS.map((pillar, idx) => {
                const PillarIcon = pillar.Icon;
                return (
                  <BlurFade key={pillar.index} delayMs={idx * 60}>
                    <div
                      className={`flex h-full flex-col justify-between gap-6 rounded-md border border-border border-t-4 ${pillar.accent} bg-card p-6 shadow-sm transition-transform duration-150 hover:-translate-y-0.5`}
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-muted-foreground">{pillar.index}</span>
                          <span className="grid size-9 place-items-center rounded-md border border-border bg-background text-primary shadow-2xs">
                            <PillarIcon weight="duotone" className="size-4.5" />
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
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-[#0f2419] text-[#f4f2ec]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-8 text-xs sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded bg-[var(--acid-lime)] text-[#11240a]">
              <Recycle className="size-4" />
            </span>
            <div className="flex flex-col">
              <span className="font-semibold tracking-tight text-[#f4f2ec]">WasteOS</span>
              <span className="font-mono text-[11px] text-[#9eb3a6]">
                Circular Recovery &amp; Facility Operations
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-[#c7d4cc]">
            <Link href="/demo" className="hover:text-[var(--acid-lime)]">
              Public Demo
            </Link>
            <Link href="/dashboard" className="hover:text-[var(--acid-lime)]">
              Overview
            </Link>
            <Link href="/scan" className="hover:text-[var(--acid-lime)]">
              Scanner
            </Link>
            <Link href="/reloop" className="hover:text-[var(--acid-lime)]">
              ReLoop
            </Link>
            <Link href="/ops" className="hover:text-[var(--acid-lime)]">
              Operations
            </Link>
            <Link href="/settings" className="hover:text-[var(--acid-lime)]">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
