"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/error-banner";
import { assignMemberToProject } from "./actions";
import type { EligibleEngineer } from "./page";

interface AssignMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  eligibleEngineers: EligibleEngineer[];
  onAssigned: () => void;
}

export function AssignMemberDialog({
  open,
  onOpenChange,
  projectId,
  eligibleEngineers,
  onAssigned,
}: AssignMemberDialogProps) {
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    if (loading) return;
    setUserId("");
    setError(null);
    onOpenChange(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await assignMemberToProject(projectId, userId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Unable to assign member");
      return;
    }

    setUserId("");
    onAssigned();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Assign Site Engineer</h2>
          <button
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="mb-4 text-sm text-muted-foreground">
          Select an active Site Engineer from your organization to assign to this
          project.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {eligibleEngineers.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                No eligible Site Engineers available.
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                Only active Site Engineers from your organization can be
                assigned.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium mb-1">
                Site Engineer <span className="text-red-500">*</span>
              </label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              >
                <option value="">Select an engineer...</option>
                {eligibleEngineers.map((engineer) => (
                  <option key={engineer.userId} value={engineer.userId}>
                    {engineer.fullName} — {engineer.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !userId || eligibleEngineers.length === 0}
            >
              {loading ? "Assigning..." : "Assign"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
