"use client";

import { useState } from "react";
import { toggleVisibilitySetting } from "./actions";
import type { VisibilityCategory } from "./types";

const CATEGORY_LABELS: Record<VisibilityCategory, string> = {
  progress: "Progress",
  milestones: "Milestones",
  site_updates: "Site Updates",
  photos: "Photos",
  documents: "Documents",
  issues: "Issues",
  decisions: "Decisions",
  change_orders: "Change Orders",
  payments: "Payments",
};

interface ToggleSwitchProps {
  category: VisibilityCategory;
  projectId: string;
  initialValue: boolean;
}

export function ToggleSwitch({ category, projectId, initialValue }: ToggleSwitchProps) {
  const [enabled, setEnabled] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justChanged, setJustChanged] = useState(false);

  async function handleToggle() {
    const newValue = !enabled;
    const previousValue = enabled;

    setLoading(true);
    setError(null);

    // Optimistic update
    setEnabled(newValue);

    const result = await toggleVisibilitySetting(projectId, category, newValue);

    if (!result.success) {
      // Revert on failure
      setEnabled(previousValue);
      setError(result.error ?? "Failed to update");
    } else {
      setJustChanged(true);
      setTimeout(() => setJustChanged(false), 2000);
    }

    setLoading(false);
  }

  return (
    <div className="flex items-center justify-between rounded-lg border p-4">
      <div className="flex-1">
        <span className="text-sm font-medium">{CATEGORY_LABELS[category]}</span>
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{error}</p>
        )}
        {justChanged && !error && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Saved</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        disabled={loading}
        onClick={handleToggle}
        className={`
          relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full
          border-2 border-transparent transition-colors duration-200
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
          disabled:cursor-not-allowed disabled:opacity-50
          ${enabled ? "bg-primary" : "bg-input"}
        `}
      >
        <span
          className={`
            pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0
            transition-transform duration-200
            ${enabled ? "translate-x-5" : "translate-x-0"}
          `}
        />
      </button>
    </div>
  );
}
