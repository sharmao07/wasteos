import Link from 'next/link';
import { Recycle } from 'lucide-react';
import { LoginForm } from '@/components/login-form';
import { Button } from '@/components/ui/button';
import { getIntegrationStatus } from '@/lib/env';

export default function LoginPage() {
  const status = getIntegrationStatus();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
            <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
              <Recycle className="size-4" />
            </span>
            <span>WasteOS</span>
          </Link>
          <Button render={<Link href="/dashboard" />} variant="ghost" size="sm">
            Back to Workspace
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sign in to WasteOS
          </h1>
          <p className="text-sm text-muted-foreground">
            Access organization workspaces, facility disposal rules, and recovery records.
          </p>
        </div>

        <LoginForm status={status} />
      </main>
    </div>
  );
}
