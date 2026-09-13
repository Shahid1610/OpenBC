"use client";

import { FormEvent, useState } from "react";
import { createWorker, updateWorker } from "./actions";

export type WorkerData = {
  id: string;
  worker_code: string;
  full_name: string;
  trade: string;
  trade_category: string | null;
  wage_per_day: number;
  phone: string | null;
  aadhaar_number?: string | null;
  status: "active" | "inactive";
};

type Props = {
  projectId: string;
  worker?: WorkerData | null;
  onSuccess?: () => void;
  onCancel?: () => void;
};

export default function WorkerCreateForm({
  projectId,
  worker = null,
  onSuccess = () => {},
  onCancel = () => {},
}: Props) {
  const isEditing = Boolean(worker);

  const [fullName, setFullName] = useState(worker?.full_name ?? "");
  const [trade, setTrade] = useState(worker?.trade ?? "");
  const [tradeCategory, setTradeCategory] = useState(worker?.trade_category ?? "");
  const [wagePerDay, setWagePerDay] = useState(worker ? String(worker.wage_per_day) : "");
  const [phone, setPhone] = useState(worker?.phone ?? "");
  const [aadhaarNumber, setAadhaarNumber] = useState(worker?.aadhaar_number ?? "");
  const [status, setStatus] = useState<"active" | "inactive">(worker?.status ?? "active");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedName = fullName.trim();
    const trimmedTrade = trade.trim();

    if (!trimmedName) {
      setError("Worker name is required.");
      return;
    }

    if (!trimmedTrade) {
      setError("Trade is required.");
      return;
    }

    const wage = Number(wagePerDay || 0);
    if (!Number.isFinite(wage) || wage < 0) {
      setError("Wage per day must be 0 or greater.");
      return;
    }

    // Validate Aadhaar if entered
    const cleanAadhaar = aadhaarNumber.replace(/[\s-]/g, "").trim();
    if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
      setError("Aadhaar card number must be exactly 12 numeric digits.");
      return;
    }

    setSaving(true);

    try {
      if (isEditing && worker) {
        await updateWorker(projectId, {
          id: worker.id,
          fullName: trimmedName,
          trade: trimmedTrade,
          tradeCategory: tradeCategory.trim() || undefined,
          wagePerDay: wage,
          phone: phone.trim() || undefined,
          aadhaarNumber: cleanAadhaar || undefined,
          status,
        });
      } else {
        await createWorker(projectId, {
          fullName: trimmedName,
          trade: trimmedTrade,
          tradeCategory: tradeCategory.trim() || undefined,
          wagePerDay: wage,
          phone: phone.trim() || undefined,
          aadhaarNumber: cleanAadhaar || undefined,
        });
      }

      setSaving(false);
      onSuccess();
    } catch (err: unknown) {
      setSaving(false);
      setError(err instanceof Error ? err.message : (isEditing ? "Unable to update worker." : "Unable to create worker."));
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-lg border bg-card p-6"
    >
      <div>
        <h3 className="text-lg font-semibold">
          {isEditing ? `Edit Worker (${worker?.worker_code})` : "Add Worker"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {isEditing
            ? "Update worker details, trade, wage, phone, and Aadhaar."
            : "Create an individual worker in your organization. Worker code will be generated automatically."}
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium">Full Name *</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Arun Kumar"
            required
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Trade *</label>
          <input
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder="Mason"
            required
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Trade Category</label>
          <input
            value={tradeCategory}
            onChange={(e) => setTradeCategory(e.target.value)}
            placeholder="Skilled / Semi-Skilled / Helper"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Wage Per Day (₹) *</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={wagePerDay}
            onChange={(e) => setWagePerDay(e.target.value)}
            placeholder="800"
            required
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Phone</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Aadhaar Card Number</label>
          <input
            type="text"
            value={aadhaarNumber}
            onChange={(e) => setAadhaarNumber(e.target.value)}
            placeholder="12-digit Aadhaar (e.g. 1234 5678 9012)"
            maxLength={14}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            12 digits. Normalized and organization-scoped.
          </p>
        </div>

        {isEditing && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update Worker" : "Create Worker")}
        </button>
      </div>
    </form>
  );
}
