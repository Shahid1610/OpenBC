"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconX, IconUserPlus } from "@tabler/icons-react";
import { addEmployeeAction } from "../actions";

interface AddEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nextEmployeeNumber: string;
  onSuccess: () => void;
}

export function AddEmployeeDialog({
  open,
  onOpenChange,
  nextEmployeeNumber,
  onSuccess,
}: AddEmployeeDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dateOfJoining, setDateOfJoining] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [currentSalary, setCurrentSalary] = useState("");

  if (!open) return null;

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
    if (!dateOfJoining) {
      setError("Please enter date of joining.");
      return;
    }
    const salaryNum = Number(currentSalary);
    if (isNaN(salaryNum) || salaryNum < 0) {
      setError("Please enter a valid monthly salary.");
      return;
    }

    try {
      setLoading(true);
      const res = await addEmployeeAction({
        name: name.trim(),
        designation: designation.trim(),
        gender,
        date_of_birth: dateOfBirth,
        phone: phone.trim(),
        email: email.trim() || undefined,
        date_of_joining: dateOfJoining,
        current_salary: salaryNum,
      });

      if (!res.success) {
        setError(res.error || "Failed to add employee.");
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
      <div className="relative w-full max-w-2xl rounded-xl border bg-card p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <IconUserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Add New Employee</h2>
              <p className="text-xs text-muted-foreground">
                Assigned Employee ID:{" "}
                <span className="font-semibold text-primary">{nextEmployeeNumber}</span>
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

        {error && (
          <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Employee Name <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="e.g. Arun Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {/* Designation */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Designation <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="e.g. Site Engineer, Supervisor"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                required
              />
            </div>

            {/* Date of Joining */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Date of Joining <span className="text-destructive">*</span>
              </label>
              <Input
                type="date"
                value={dateOfJoining}
                onChange={(e) => setDateOfJoining(e.target.value)}
                required
              />
            </div>

            {/* Gender */}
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

            {/* Date of Birth */}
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

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Phone Number <span className="text-destructive">*</span>
              </label>
              <Input
                type="tel"
                placeholder="e.g. +91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            {/* Monthly Salary */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Salary Per Month (₹) <span className="text-destructive">*</span>
              </label>
              <Input
                type="number"
                min="0"
                step="100"
                placeholder="e.g. 40000"
                value={currentSalary}
                onChange={(e) => setCurrentSalary(e.target.value)}
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-foreground">
                Email Address (Optional)
              </label>
              <Input
                type="email"
                placeholder="e.g. arun@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Adding Employee..." : "Add Employee"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
