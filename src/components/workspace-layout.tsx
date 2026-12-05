import { Suspense } from 'react';
import { getWorkspaceContext } from '@/lib/auth';
import { AppShell } from './app-shell';

async function WorkspaceShellInner({ children }: { children: React.ReactNode }) {
  const ctx = await getWorkspaceContext();

  return (
    <AppShell
      authenticated={ctx.authenticated}
      configured={ctx.configured}
      profile={ctx.profile}
      memberships={ctx.memberships}
      activeOrgId={ctx.activeOrganization?.id ?? null}
    >
      {children}
    </AppShell>
  );
}

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-10">
          <div className="h-10 w-56 rounded-md bg-muted" />
          <div className="h-48 rounded-lg border bg-card" />
        </div>
      }
    >
      <WorkspaceShellInner>{children}</WorkspaceShellInner>
    </Suspense>
  );
}
