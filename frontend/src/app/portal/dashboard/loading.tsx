export default function ClientPortalDashboardLoading() {
  return (
    <main className="space-y-8 p-8">
      <section>
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted" />

        <div className="mt-3 h-5 w-72 animate-pulse rounded-md bg-muted" />
      </section>

      <section className="rounded-lg border p-6">
        <div className="h-7 w-64 animate-pulse rounded-md bg-muted" />

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
              <div className="h-5 w-40 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border p-6">
        <div className="h-7 w-64 animate-pulse rounded-md bg-muted" />

        <div className="mt-6 space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-md bg-muted"
            />
          ))}
        </div>
      </section>
    </main>
  );
}
