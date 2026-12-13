import { Suspense } from 'react';
import Link from 'next/link';
import { Recycle, ShieldCheck } from 'lucide-react';
import { LoginForm } from '@/components/login-form';
import { DotPattern } from '@/components/magic/dot-pattern';
import { BlurFade } from '@/components/magic/blur-fade';
import { Button } from '@/components/ui/button';
import { getIntegrationStatus } from '@/lib/env';

export default function LoginPage() {
  const status = getIntegrationStatus();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
            <span className="grid size-7 place-items-center rounded-sm bg-primary text-[var(--acid-lime)]">
              <Recycle className="size-4" />
            </span>
            <span>WasteOS</span>
          </Link>
          <Button render={<Link href="/dashboard" />} variant="ghost" size="sm">
            Back to Workspace
          </Button>
        </div>
      </header>

      <main className="bg-editorial-grid relative flex-1 overflow-hidden">
        <DotPattern className="opacity-40" />
        <div className="relative z-10 mx-auto grid w-full max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start lg:py-14">
          <BlurFade>
            <div className="flex flex-col gap-5 border border-border bg-card p-6 shadow-xs">
            <div className="inline-flex w-fit items-center gap-2 font-mono text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" />
              <span>Workspace Authentication</span>
            </div>
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              Sign in to WasteOS
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Access your organization&apos;s facility disposal rules, AI waste scanner, ReLoop
              recovery marketplace, and operations audit exports.
            </p>
            <div className="flex flex-col gap-2 border-t border-border pt-4 font-mono text-xs text-muted-foreground">
              <span>• Cookie-verified @supabase/ssr session</span>
              <span>• Organization-isolated PostgreSQL RLS</span>
              <span>• Append-only verified recovery ledger</span>
            </div>
          </div>
          </BlurFade>

          <div className="min-w-0">
            <Suspense fallback={<div className="h-96 border border-border bg-card" />}>
              <LoginForm status={status} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
