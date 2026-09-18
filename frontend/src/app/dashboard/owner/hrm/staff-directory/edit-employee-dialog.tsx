"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconX, IconUserEdit } from "@tabler/icons-react";
import { editEmployeeAction } from "../actions";
import type { HrmEmployee } from "../types";

interface EditEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: HrmEmployee | null;
  onSuccess: () => void;
}

function EditEmployeeForm({
  employee,
  onCancel,
  onSuccess,
}: {
  employee: HrmEmployee;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(employee.name || "");
  const [designation, setDesignation] = useState(employee.designation || "");
  const [gender, setGender] = useState<"male" | "female" | "other">(
    employee.gender || "male"
  );
  const [dateOfBirth, setDateOfBirth] = useState(employee.date_of_birth || "");
  const [phone, setPhone] = useState(employee.phone || "");
  const [email, setEmail] = useState(employee.email || "");
  const [currentSalary, setCurrentSalary] = useState(
    String(employee.current_salary || "0")
  );
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState(
    new Date().toISOString().split("T")[0]
  );

  const originalSalary = Number(employee.current_salary || 0);
  const enteredSalary = Number(currentSalary || 0);
  const isSalaryChanged = originalSalary !== enteredSalary;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter employee name.");
      return;
    }
    if (!designation.trim()) {
      setError("Please enter designation.");
      return;
    }
    if (!dateOfBirth) {
      setError("Please enter date of birth.");
      return;
    }
    if (!phone.trim()) {
      setError("Please enter phone number.");
      return;
    }
    const salaryNum = Number(currentSalary);
    if (isNaN(salaryNum) || salaryNum < 0) {
      setError("Please enter a valid monthly salary.");
      return;
    }

    try {
      setLoading(true);
      const res = await editEmployeeAction(employee.id, {
        name: name.trim(),
        designation: designation.trim(),
        gender,
        date_of_birth: dateOfBirth,
        phone: phone.trim(),
        email: email.trim() || undefined,
        current_salary: salaryNum,
        salary_effective_from: isSalaryChanged ? salaryEffectiveFrom : undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to update employee.");
        return;
      }

      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-2xl rounded-xl border bg-card p-6 shadow-xl max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between border-b pb-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <IconUserEdit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Edit Employee Details</h2>
            <p className="text-xs text-muted-foreground">
              Employee ID:{" "}
              <span className="font-semibold text-primary">{employee.employee_number}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Employee Name <span className="text-destructive">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Designation <span className="text-destructive">*</span>
            </label>
            <Input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Gender <span className="text-destructive">*</span>
            </label>
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female" | "other")}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Date of Birth <span className="text-destructive">*</span>
            </label>
            <Input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Phone Number <span className="text-destructive">*</span>
            </label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Email Address (Optional)
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-foreground">
              Monthly Salary (₹) <span className="text-destructive">*</span>
            </label>
            <Input
              type="number"
              min="0"
              step="100"
              value={currentSalary}
              onChange={(e) => setCurrentSalary(e.target.value)}
              required
            />
          </div>

          {isSalaryChanged && (
            <div className="rounded-md border border-primary/20 bg-primary/5 p-2.5">
              <label className="block text-xs font-semibold mb-1 text-foreground">
                New Salary Effective From <span className="text-destructive">*</span>
              </label>
              <Input
                type="date"
                value={salaryEffectiveFrom}
                onChange={(e) => setSalaryEffectiveFrom(e.target.value)}
                required
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                Salary history will be preserved. Past payroll runs will retain past salary rates.
              </p>
            </div>
          )}

        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Saving Changes..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function EditEmployeeDialog({
  open,
  onOpenChange,
  employee,
  onSuccess,
}: EditEmployeeDialogProps) {
  if (!open || !employee) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <EditEmployeeForm
        key={employee.id}
        employee={employee}
        onCancel={() => onOpenChange(false)}
        onSuccess={() => {
          onSuccess();
          onOpenChange(false);
        }}
      />
    </div>
  );
}
