export default function GlobalLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6" role="status" aria-label="Loading WasteOS">
      <div className="h-8 w-48 rounded-md bg-muted" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-32 rounded-lg border bg-card" />
        <div className="h-32 rounded-lg border bg-card" />
        <div className="h-32 rounded-lg border bg-card" />
      </div>
    </div>
  );
}
