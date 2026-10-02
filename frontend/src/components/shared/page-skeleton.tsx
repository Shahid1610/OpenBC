export function PageSkeleton({
  title = true,
  cards = 3,
  rows = 6,
}: {
  title?: boolean;
  cards?: number;
  rows?: number;
}) {
  return (
    <div className="space-y-4">
      {title && (
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-md bg-muted" />
          <div className="h-4 w-80 max-w-full rounded-md bg-muted" />
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-5 w-28 rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-4 rounded bg-muted"
            style={{ width: `${85 - (i % 5) * 9}%` }}
          />
        ))}
      </div>
    </div>
  );
}