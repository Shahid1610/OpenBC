"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconX, IconUserCheck, IconInfoCircle } from "@tabler/icons-react";
import { rejoinEmployeeAction } from "../actions";
import type { HrmEmployee } from "../types";

interface RejoinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: HrmEmployee | null;
  onSuccess: () => void;
}

export function RejoinDialog({
  open,
  onOpenChange,
  employee,
  onSuccess,
}: RejoinDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newJoiningDate, setNewJoiningDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [newDesignation, setNewDesignation] = useState("");
  const [newMonthlySalary, setNewMonthlySalary] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  if (!open || !employee) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!newJoiningDate) {
      setError("Please select the new date of joining.");
      return;
    }
    if (!newDesignation.trim()) {
      setError("Please enter the new designation.");
      return;
    }
    const salaryNum = Number(newMonthlySalary);
    if (isNaN(salaryNum) || salaryNum <= 0) {
      setError("Please enter a valid new monthly salary.");
      return;
    }

    try {
      setLoading(true);
      const res = await rejoinEmployeeAction(employee.id, {
        newJoiningDate,
        newDesignation: newDesignation.trim(),
        newMonthlySalary: salaryNum,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to rejoin employee.");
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
      <div className="relative w-full max-w-lg rounded-xl border bg-card p-6 shadow-xl">
        <div className="flex items-center justify-between border-b pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <IconUserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Rejoin Former Employee</h2>
              <p className="text-xs text-muted-foreground">
                Employee:{" "}
                <span className="font-semibold text-foreground">
                  {employee.employee_number} - {employee.name}
                </span>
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

        <div className="mb-4 rounded-lg border border-blue-200 dark:border-blue-900/40 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          <IconInfoCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Rejoining Rule:</strong> Reusing the same employee ID{" "}
            <strong>{employee.employee_number}</strong>. A new employment period and salary
            revision will be created, retaining all previous employment history.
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
              New Date of Joining <span className="text-destructive">*</span>
            </label>
            <Input
              type="date"
              value={newJoiningDate}
              onChange={(e) => setNewJoiningDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              New Designation <span className="text-destructive">*</span>
            </label>
            <Input
              placeholder={`Previous: ${employee.designation}`}
              value={newDesignation}
              onChange={(e) => setNewDesignation(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              New Monthly Salary (₹) <span className="text-destructive">*</span>
            </label>
            <Input
              type="number"
              min="0"
              step="100"
              placeholder={`Previous: ₹${Number(employee.current_salary || 0).toLocaleString("en-IN")}`}
              value={newMonthlySalary}
              onChange={(e) => setNewMonthlySalary(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Updated Phone (Optional)
              </label>
              <Input
                type="tel"
                placeholder={employee.phone}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Updated Email (Optional)
              </label>
              <Input
                type="email"
                placeholder={employee.email || "Add email"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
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
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={loading}
            >
              {loading ? "Rejoining..." : "Rejoin Employee"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
