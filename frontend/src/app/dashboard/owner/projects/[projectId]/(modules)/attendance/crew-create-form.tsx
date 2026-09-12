"use client";

import { FormEvent, useState } from "react";
import { createContractorCrew, updateContractorCrew } from "./crew-actions";

export type CrewData = {
  id: string;
  project_id: string | null;
  company_name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contracted_headcount: number;
  default_work_scope: string | null;
  status: "active" | "completed" | "terminated";
};

type Props = {
  projectId: string;
  crew?: CrewData | null;
  onSuccess?: () => void;
  onCancel?: () => void;
};

export default function CrewCreateForm({
  projectId,
  crew = null,
  onSuccess = () => {},
  onCancel = () => {},
}: Props) {
  const isEditing = Boolean(crew);

  const [companyName, setCompanyName] = useState(crew?.company_name ?? "");
  const [contactPerson, setContactPerson] = useState(crew?.contact_person ?? "");
  const [contactPhone, setContactPhone] = useState(crew?.contact_phone ?? "");
  const [workScope, setWorkScope] = useState(crew?.default_work_scope ?? "");
  const [status, setStatus] = useState<"active" | "completed" | "terminated">(
    crew?.status ?? "active"
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedCompany = companyName.trim();
    if (!trimmedCompany) {
      setError("Company name is required.");
      return;
    }

    setSaving(true);

    if (isEditing && crew) {
      const result = await updateContractorCrew(projectId, {
        id: crew.id,
        companyName: trimmedCompany,
        contactPerson: contactPerson.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        contractedHeadcount: 0,
        defaultWorkScope: workScope.trim() || undefined,
        status,
      });

      setSaving(false);

      if (!result.success) {
        setError(result.error || "Unable to update contractor crew.");
        return;
      }

      onSuccess();
    } else {
      const result = await createContractorCrew(projectId, {
        companyName: trimmedCompany,
        contactPerson: contactPerson.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        contractedHeadcount: 0,
        defaultWorkScope: workScope.trim() || undefined,
      });

      setSaving(false);

      if (!result.success) {
        setError(result.error || "Unable to create contractor crew.");
        return;
      }

      onSuccess();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-lg border bg-card p-6"
    >
      <div>
        <h3 className="text-lg font-semibold">
          {isEditing ? `Edit Contractor Crew (${crew?.company_name})` : "Add Contractor Crew"}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {isEditing
            ? "Update contractor crew details and work scope for this project."
            : "Add a contractor crew working on this project."}
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium">Company Name *</label>
          <input
            value={companyName}
            onChange={(event) => setCompanyName(event.target.value)}
            placeholder="ABC Construction"
            required
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Contact Person</label>
          <input
            value={contactPerson}
            onChange={(event) => setContactPerson(event.target.value)}
            placeholder="Ramesh Kumar"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Contact Phone</label>
          <input
            type="tel"
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            placeholder="9876543210"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium">Default Work Scope</label>
          <textarea
            value={workScope}
            onChange={(event) => setWorkScope(event.target.value)}
            placeholder="Masonry work, plastering and block work"
            rows={3}
            className="w-full resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {isEditing && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Status</label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "active" | "completed" | "terminated")
              }
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="terminated">Terminated</option>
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
          className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update Crew" : "Create Crew")}
        </button>
      </div>
    </form>
  );
}
