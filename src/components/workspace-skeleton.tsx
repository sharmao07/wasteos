export function WorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading workspace">
      {/* Header skeleton */}
      <div className="flex flex-col gap-2 border-b border-border pb-4">
        <div className="h-8 w-56 rounded-sm bg-muted animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-80 max-w-full rounded-sm bg-muted/70 animate-pulse motion-reduce:animate-none" />
      </div>

      {/* KPI strip skeleton */}
      <div className="grid divide-y divide-border border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="flex flex-col gap-3 p-5">
            <div className="h-3 w-24 rounded-xs bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-20 rounded-xs bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-32 rounded-xs bg-muted/70 animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* Content skeleton */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-64 rounded-sm border border-border bg-card p-5">
          <div className="h-4 w-40 rounded-xs bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="mt-4 h-44 rounded-xs bg-muted/50 animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-64 rounded-sm border border-border bg-card p-5">
          <div className="h-4 w-40 rounded-xs bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="mt-4 h-44 rounded-xs bg-muted/50 animate-pulse motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}
