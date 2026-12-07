import { Suspense } from 'react';
import { OpsDashboard } from '@/components/ops-dashboard';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { getWorkspaceContext } from '@/lib/auth';
import { loadOpsDashboardData, type OpsDashboardPayload } from '@/lib/ops-service';
import { createServerSupabase } from '@/lib/supabase/server';

async function OpsContent() {
  const ctx = await getWorkspaceContext();
  let initialData: OpsDashboardPayload | null = null;

  if (ctx.authenticated && ctx.activeOrganization) {
    const supabase = await createServerSupabase();
    if (supabase) {
      initialData = await loadOpsDashboardData(supabase, ctx);
    }
  }

  return (
    <OpsDashboard
      authenticated={ctx.authenticated}
      userId={ctx.userId}
      userRole={ctx.activeMembership?.role ?? null}
      activeOrganization={ctx.activeOrganization}
      initialData={initialData}
    />
  );
}

export default function OpsPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<WorkspaceSkeleton />}>
        <OpsContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
