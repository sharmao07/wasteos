'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, FileCheck2, Lock, ScanLine, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface StageInfo {
  step: string;
  key: 'scanned' | 'listed' | 'claimed' | 'collected' | 'recovered';
  title: string;
  actor: string;
  summary: string;
  ledgerState: string;
  impactDelta: string;
}

const STAGES: StageInfo[] = [
  {
    step: '01',
    key: 'scanned',
    title: 'AI Vision + Rules',
    actor: 'Resident / Staff',
    summary:
      'Gemini detects individual objects and bounding boxes; deterministic rules check local facility policy.',
    ledgerState: 'items.current_status = scanned',
    impactDelta: '0.00 kg (unverified)',
  },
  {
    step: '02',
    key: 'listed',
    title: 'ReLoop Listed',
    actor: 'Facility Coordinator',
    summary:
      'Recoverable items are routed to Reuse, Repair, Donation, Resale, or Recycling with pickup window.',
    ledgerState: 'recovery_listings.status = listed',
    impactDelta: '0.00 kg (pending)',
  },
  {
    step: '03',
    key: 'claimed',
    title: 'Partner Claimed',
    actor: 'Verified Partner',
    summary:
      'Atomic PostgreSQL RPC locks the listing to one partner, preventing concurrent double-claims.',
    ledgerState: 'claim_recovery_listing() -> claimed',
    impactDelta: '0.00 kg (reserved)',
  },
  {
    step: '04',
    key: 'collected',
    title: 'Handover Collected',
    actor: 'Recovery Courier',
    summary:
      'Physical pickup is logged on the immutable status_events trail before weighing.',
    ledgerState: 'mark_listing_collected() -> collected',
    impactDelta: '0.00 kg (in transit)',
  },
  {
    step: '05',
    key: 'recovered',
    title: 'Verified Recovered',
    actor: 'Partner / Admin',
    summary:
      'Receipt or photo evidence + positive verified kilograms unlock environmental impact totals.',
    ledgerState: 'verify_listing_recovery() -> recovered',
    impactDelta: '+1.40 kg verified',
  },
];

export function LandingLifecycleDemo() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STAGES[activeIdx];

  return (
    <div className="flex flex-col overflow-hidden border border-border bg-card">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-border bg-[var(--surface-sunken)] px-4 py-2.5">
        <span className="font-mono text-xs text-muted-foreground">
          LEDGER PREVIEW · {current.step} / 05
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-mono text-[11px] font-medium',
            current.key === 'recovered'
              ? 'bg-[var(--acid-lime)] text-[var(--acid-lime-ink)]'
              : 'bg-secondary text-secondary-foreground'
          )}
        >
          {current.key}
        </span>
      </div>

      {/* Interactive Stage Selector */}
      <div className="grid grid-cols-5 border-b border-border" role="tablist" aria-label="Lifecycle stages">
        {STAGES.map((stage, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={stage.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIdx(idx)}
              className={cn(
                'flex flex-col items-start gap-0.5 border-r border-border px-2.5 py-2.5 text-left transition-colors duration-150 last:border-r-0',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span className="font-mono text-[10px] opacity-75">{stage.step}</span>
              <span className="truncate text-xs font-medium capitalize">{stage.key}</span>
            </button>
          );
        })}
      </div>

      {/* Visual + Detail */}
      <div className="grid gap-4 p-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center">
        <div className="relative aspect-square overflow-hidden border border-border bg-[var(--surface-sunken)]">
          <Image
            src="/samples/sample-campus-multi.jpg"
            alt="Sample campus waste stream with bounding box overlay"
            fill
            sizes="160px"
            className="object-cover"
          />
          {activeIdx === 0 && (
            <div
              className="absolute border-2 border-[var(--acid-lime)] bg-[var(--acid-lime)]/15"
              style={{ top: '16.7%', left: '16%', height: '52.6%', width: '19.7%' }}
            >
              <span className="absolute -top-5 left-0 bg-primary px-1 py-0.5 font-mono text-[9px] text-[var(--acid-lime)]">
                PLA #7
              </span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold tracking-tight text-foreground">
              {current.title}
            </h3>
            <span className="font-mono text-xs text-muted-foreground">{current.actor}</span>
          </div>
          <p className="min-h-[4.5rem] text-sm leading-relaxed text-muted-foreground">{current.summary}</p>
          <div className="grid min-w-0 gap-1.5 border-t border-border pt-2.5 font-mono text-xs">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="shrink-0 text-muted-foreground">State</span>
              <span className="min-w-0 break-all text-right text-foreground">{current.ledgerState}</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="shrink-0 text-muted-foreground">Verified Impact</span>
              <span
                className={cn(
                  'min-w-0 break-words text-right tabular-nums font-medium',
                  current.key === 'recovered' ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                {current.impactDelta}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action */}
      <div className="flex items-center justify-between border-t border-border bg-[var(--surface-sunken)]/60 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {current.key === 'scanned' && <ScanLine className="size-3.5 text-primary" />}
          {current.key === 'listed' && <FileCheck2 className="size-3.5 text-primary" />}
          {current.key === 'claimed' && <Lock className="size-3.5 text-primary" />}
          {current.key === 'collected' && <Truck className="size-3.5 text-primary" />}
          {current.key === 'recovered' && <CheckCircle2 className="size-3.5 text-primary" />}
          <span>Append-only audit trail</span>
        </div>
        <Button render={<Link href="/demo" />} variant="link" size="xs" className="h-auto p-0">
          Try Demo Sandbox
          <ArrowUpRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
