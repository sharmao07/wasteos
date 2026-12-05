import { ArrowRight, Recycle } from 'lucide-react';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const RECOVERY_HIERARCHY = [
  { rank: '1. Reuse', detail: 'Route working items directly to a recipient within the workspace.' },
  { rank: '2. Repair / Refurbish', detail: 'Match fixable laptops, phones, and equipment to campus or local repairers.' },
  { rank: '3. Donate / Resell', detail: 'Transfer usable goods to vetted community organizations or peers.' },
  { rank: '4. Certified Material Recovery', detail: 'Send non-repairable electronics and batteries to certified recyclers.' },
  { rank: '5. Safe Disposal', detail: 'Fallback residual path when higher-value recovery routes are unavailable.' },
];

export default function ReloopPlaceholderPage() {
  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              ReLoop Recovery Market
            </h1>
            <Badge variant="outline">Phase 3 Placeholder</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Circular listings, partner claiming, and handover status events will launch here in Phase 3.
          </p>
        </div>

        <Alert>
          <Recycle className="size-4" />
          <AlertTitle>ReLoop UI deferred to Phase 3</AlertTitle>
          <AlertDescription>
            The underlying <code>recovery_listings</code> and append-only <code>status_events</code> tables
            and lifecycle guards are already defined in Phase 1 migrations.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configured Recovery Priority &amp; Lifecycle</CardTitle>
            <CardDescription>
              E-waste (laptops, phones, chargers, batteries) is the first specialized category.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {['listed', 'claimed', 'collected', 'recovered'].map((step, i) => (
                <div key={step} className="flex items-center gap-2">
                  <Badge variant={step === 'recovered' ? 'default' : 'secondary'} className="font-mono text-xs">
                    {step}
                  </Badge>
                  {i < 3 && <ArrowRight className="size-3.5 text-muted-foreground" />}
                </div>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {RECOVERY_HIERARCHY.map((tier) => (
                <div key={tier.rank} className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-sm font-medium text-foreground">{tier.rank}</p>
                  <p className="text-xs text-muted-foreground">{tier.detail}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  );
}
