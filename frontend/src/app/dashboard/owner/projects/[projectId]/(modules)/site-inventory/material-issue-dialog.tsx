"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { issueMaterial } from "./actions";
import type {
  SiteInventoryItem,
  RecipientCrew,
  RecipientWorker,
  ProjectTask,
  ProjectPhase,
} from "./types";

export function MaterialIssueDialog({
  projectId,
  stockItems,
  crews,
  workers,
  tasks,
  phases,
  open,
  onOpenChange,
  onSuccess,
}: {
  projectId: string;
  stockItems: SiteInventoryItem[];
  crews: RecipientCrew[];
  workers: RecipientWorker[];
  tasks: ProjectTask[];
  phases: ProjectPhase[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const availableItems = stockItems.filter((s) => s.quantity_on_hand > 0 && s.material);

  const [materialId, setMaterialId] = useState<string>(availableItems[0]?.material_id || "");
  const [quantity, setQuantity] = useState("");
  const [recipientType, setRecipientType] = useState<"crew" | "worker" | "general">("crew");
  const [crewId, setCrewId] = useState<string>(crews[0]?.id || "");
  const [workerId, setWorkerId] = useState<string>(workers[0]?.id || "");
  const [issuedToName, setIssuedToName] = useState("");
  const [taskId, setTaskId] = useState<string>("");
  const [phaseId, setPhaseId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleClose() {
    if (!isSubmitting) {
      onOpenChange(false);
    }
  }

  const selectedItem = availableItems.find((s) => s.material_id === (materialId || availableItems[0]?.material_id));
  const maxAvailable = selectedItem ? selectedItem.quantity_on_hand : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const targetMaterialId = materialId || availableItems[0]?.material_id;
    if (!targetMaterialId) {
      setError("Please select a material with available stock.");
      return;
    }

    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      setError("Quantity issued must be greater than zero.");
      return;
    }

    if (qty > maxAvailable) {
      setError(`Cannot issue ${qty}. Only ${maxAvailable} ${selectedItem?.material?.unit_of_measure} available in stock.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await issueMaterial(projectId, {
        material_id: targetMaterialId,
        quantity: qty,
        contractor_crew_id: recipientType === "crew" ? crewId || crews[0]?.id || null : null,
        worker_id: recipientType === "worker" ? workerId || workers[0]?.id || null : null,
        issued_to_name: recipientType === "general" ? issuedToName.trim() || "General Site Use" : null,
        task_id: taskId || null,
        phase_id: phaseId || null,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to record material issue.");
        return;
      }

      setQuantity("");
      setNotes("");
      setIssuedToName("");
      onOpenChange(false);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border bg-white dark:bg-zinc-900 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4 border-b pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Issue Material (Stock OUT)</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Allocate and issue physical material from site store to a crew, worker, or task.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md dark:bg-red-950/40 dark:border-red-800 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">
              Select Material from Stock <span className="text-red-500">*</span>
            </label>
            {availableItems.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300 text-xs rounded-md">
                No materials currently have available stock on this site. Please record a Material Receipt first.
              </div>
            ) : (
              <select
                value={materialId || availableItems[0]?.material_id}
                onChange={(e) => setMaterialId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {availableItems.map((s) => (
                  <option key={s.material_id} value={s.material_id}>
                    [{s.material?.item_code}] {s.material?.name} — Available: {s.quantity_on_hand} {s.material?.unit_of_measure}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-foreground">
                Quantity to Issue <span className="text-red-500">*</span>
              </label>
              {selectedItem && (
                <span className="text-xs text-muted-foreground">
                  Available: <span className="font-semibold text-foreground">{selectedItem.quantity_on_hand} {selectedItem.material?.unit_of_measure}</span>
                </span>
              )}
            </div>
            <Input
              type="number"
              step="0.0001"
              min="0.0001"
              max={maxAvailable}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0.00"
              required
              disabled={availableItems.length === 0}
            />
          </div>

          {/* Recipient Selection */}
          <div className="space-y-2 border-t pt-3 dark:border-zinc-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Issued To (Recipient) *
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="recipientType"
                  checked={recipientType === "crew"}
                  onChange={() => setRecipientType("crew")}
                />
                <span>Contractor Crew</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="recipientType"
                  checked={recipientType === "worker"}
                  onChange={() => setRecipientType("worker")}
                />
                <span>Individual Worker</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="recipientType"
                  checked={recipientType === "general"}
                  onChange={() => setRecipientType("general")}
                />
                <span>Other / General</span>
              </label>
            </div>

            {recipientType === "crew" && (
              <div className="pt-1">
                {crews.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No contractor crews registered for organization.</p>
                ) : (
                  <select
                    value={crewId || crews[0]?.id}
                    onChange={(e) => setCrewId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  >
                    {crews.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {recipientType === "worker" && (
              <div className="pt-1">
                {workers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No workers registered for organization.</p>
                ) : (
                  <select
                    value={workerId || workers[0]?.id}
                    onChange={(e) => setWorkerId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  >
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        [{w.worker_code}] {w.full_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {recipientType === "general" && (
              <div className="pt-1">
                <Input
                  value={issuedToName}
                  onChange={(e) => setIssuedToName(e.target.value)}
                  placeholder="Recipient name or work team..."
                />
              </div>
            )}
          </div>

          {/* Allocation to Task & Phase */}
          <div className="grid grid-cols-2 gap-3 border-t pt-3 dark:border-zinc-800">
            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Project Phase (Optional)</label>
              <select
                value={phaseId}
                onChange={(e) => setPhaseId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm"
              >
                <option value="">-- No specific phase --</option>
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Project Task (Optional)</label>
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm"
              >
                <option value="">-- No specific task --</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">Issue Remarks / Purpose</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Work area, room/floor, purpose of issue..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || availableItems.length === 0}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isSubmitting ? "Processing..." : "Confirm Issue"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
