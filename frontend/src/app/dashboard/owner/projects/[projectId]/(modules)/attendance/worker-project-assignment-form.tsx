"use client";

import { useState } from "react";
import { assignWorkerToProject } from "./assignment-actions";

type Worker = {
  id: string;
  worker_code: string;
  full_name: string;
  trade: string;
};

type Props = {
  projectId: string;
  workers: Worker[];
  onSuccess: () => void;
  onCancel: () => void;
};

export default function WorkerProjectAssignmentForm({
  projectId,
  workers,
  onSuccess,
  onCancel,
}: Props) {
  const [workerId, setWorkerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleAssign() {
    if (!workerId) {
      setError("Please select a worker.");
      return;
    }

    setError("");
    setSaving(true);

    const result = await assignWorkerToProject(projectId, workerId);

    setSaving(false);

    if (!result.success) {
      setError(result.error || "Unable to assign worker.");
      return;
    }

    onSuccess();
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-5">
        <h3 className="text-lg font-semibold">Assign Worker to Project</h3>

        <p className="text-sm text-muted-foreground">
          Select a worker who should be available for this project.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label className="text-sm font-medium">Worker</label>

        <select
          value={workerId}
          onChange={(e) => setWorkerId(e.target.value)}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Select worker</option>

          {workers.map((worker) => (
            <option key={worker.id} value={worker.id}>
              {worker.worker_code} — {worker.full_name} — {worker.trade}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleAssign}
          disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? "Assigning..." : "Assign Worker"}
        </button>
      </div>
    </div>
  );
}
