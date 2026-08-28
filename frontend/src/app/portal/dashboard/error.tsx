"use client";

import { useEffect } from "react";

interface ClientPortalDashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ClientPortalDashboardError({
  error,
  reset,
}: ClientPortalDashboardErrorProps) {
  useEffect(() => {
    console.error("Client Portal dashboard error:", error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center p-8">
      <section className="w-full max-w-md rounded-lg border p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold">
          Unable to load the Client Portal
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong while loading your project. Please try again.
        </p>

        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          Try Again
        </button>
      </section>
    </main>
  );
}
