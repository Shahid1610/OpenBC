"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconX, IconUserMinus, IconAlertTriangle } from "@tabler/icons-react";
import { markEmployeeAsLeftAction } from "../actions";
import type { HrmEmployee } from "../types";

interface MarkLeftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: HrmEmployee | null;
  onSuccess: () => void;
}

export function MarkLeftDialog({
  open,
  onOpenChange,
  employee,
  onSuccess,
}: MarkLeftDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lastWorkingDate, setLastWorkingDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [reason, setReason] = useState("");

  if (!open || !employee) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!lastWorkingDate) {
      setError("Please select the last working date.");
      return;
    }

    try {
      setLoading(true);
      const res = await markEmployeeAsLeftAction(
        employee.id,
        lastWorkingDate,
        reason.trim() || undefined
      );

      if (!res.success) {
        setError(res.error || "Failed to mark employee as left.");
        return;
      }

      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-xl border bg-card p-6 shadow-xl">
        <div className="flex items-center justify-between border-b pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <IconUserMinus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Mark Employee as Left</h2>
              <p className="text-xs text-muted-foreground">
                {employee.employee_number} · {employee.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-lg border border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <IconAlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Notice:</strong> This employee will not be permanently deleted.
            They will be archived as a <em>Former Employee</em>. All past attendance,
            payroll, and salary history will remain intact, and they can rejoin anytime.
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Last Working Date <span className="text-destructive">*</span>
            </label>
            <Input
              type="date"
              value={lastWorkingDate}
              onChange={(e) => setLastWorkingDate(e.target.value)}
              required
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              The employee will remain eligible for attendance up to this date, and will not appear for dates afterward.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Reason for Leaving (Optional)
            </label>
            <textarea
              className="w-full rounded-md border border-input bg-background p-2.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring min-h-[80px]"
              placeholder="e.g. Relocated to another city, Resigned for higher studies"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={loading}
            >
              {loading ? "Marking as Left..." : "Mark as Left"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
