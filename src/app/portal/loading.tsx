export default function PortalLoading() {
  return (
    <div
      role="status"
      aria-label="Loading portal page"
      className="space-y-6 animate-pulse motion-reduce:animate-none"
    >
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-line" />
        <div className="h-7 w-56 rounded bg-line-strong/60" />
        <div className="h-4 w-96 max-w-full rounded bg-line" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg border border-line bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-16 rounded bg-line" />
              <div className="h-5 w-14 rounded-full bg-line" />
            </div>
            <div className="h-5 w-32 rounded bg-line-strong/50" />
            <div className="h-3 w-full rounded bg-line" />
            <div className="h-3 w-3/4 rounded bg-line" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
        <div className="h-4 w-40 rounded bg-line-strong/50" />
        <div className="h-10 w-full rounded bg-line" />
        <div className="h-10 w-full rounded bg-line" />
        <div className="h-10 w-full rounded bg-line" />
      </div>
    </div>
  );
}
