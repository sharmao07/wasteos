import { BarChart3 } from 'lucide-react';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const PLANNED_OPS_FEATURES = [
  {
    title: 'Building & Drop-Off Tracking',
    detail: 'Monitor contamination reports, manual weights, and collection tasks per location.',
  },
  {
    title: 'Computed Recovery Analytics',
    detail: 'All diversion totals calculate strictly from verified `recovered` status events via v_org_impact_summary.',
  },
  {
    title: 'Local Rule Governance',
    detail: 'Facility admins maintain accepted materials, prep steps, and policy citations per workspace.',
  },
  {
    title: 'CSV Audit Exports',
    detail: 'Export verified handover events and location breakdown logs without relying on IoT bin hardware.',
  },
];

export default function OpsPlaceholderPage() {
  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Waste Operations Console
            </h1>
            <Badge variant="outline">Phase 4 Placeholder</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Facility operations, contamination reports, and verified diversion analytics will be built here in Phase 4.
          </p>
        </div>

        <Alert>
          <BarChart3 className="size-4" />
          <AlertTitle>Operations console deferred to Phase 4</AlertTitle>
          <AlertDescription>
            Organization isolation, facility locations, and the <code>v_org_impact_summary</code> view are
            already enforced in the Phase 1 database schema.
          </AlertDescription>
        </Alert>

        <div className="grid gap-4 md:grid-cols-2">
          {PLANNED_OPS_FEATURES.map((item) => (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle className="text-base">{item.title}</CardTitle>
                <CardDescription>{item.detail}</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Protected by organization-scoped PostgreSQL RLS policies.
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
