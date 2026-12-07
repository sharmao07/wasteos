import { Suspense } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { SettingsForms } from '@/components/settings-forms';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getWorkspaceContext } from '@/lib/auth';

async function SettingsContent() {
  const ctx = await getWorkspaceContext();

  if (!ctx.authenticated || !ctx.profile) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1 border-b border-border pb-4">
          <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
            Account &amp; Organization Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Authentication is required to view or update account and facility settings.
          </p>
        </div>

        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Sign in required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>Sign in via Supabase Auth on /login to manage your profile and workspace locations.</span>
            <Button render={<Link href="/login" />} variant="acid" size="sm">
              Sign in
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
          Account &amp; Organization Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, review your RLS-enforced organization role, and inspect facility locations.
        </p>
      </div>

      <SettingsForms
        profile={ctx.profile}
        activeMembership={ctx.activeMembership}
        locations={ctx.locations}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <WorkspaceLayout>
      <Suspense fallback={<WorkspaceSkeleton />}>
        <SettingsContent />
      </Suspense>
    </WorkspaceLayout>
  );
}
