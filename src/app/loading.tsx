import { WorkspaceSkeleton } from '@/components/workspace-skeleton';

export default function GlobalLoading() {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-sidebar p-4 md:block">
        <div className="flex flex-col gap-4">
          <div className="h-8 w-32 rounded-sm bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="mt-4 flex flex-col gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 w-full rounded-sm bg-muted/70 animate-pulse motion-reduce:animate-none" />
            ))}
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
          <div className="h-7 w-48 rounded-sm bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="h-7 w-24 rounded-sm bg-muted animate-pulse motion-reduce:animate-none" />
        </header>
        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <WorkspaceSkeleton />
        </main>
      </div>
    </div>
  );
}
