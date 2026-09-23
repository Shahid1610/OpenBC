"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { returnMaterial, getReturnReferences, type ReturnReferenceIssue } from "./actions";
import type {
  Material,
  RecipientCrew,
  RecipientWorker,
} from "./types";

export function MaterialReturnDialog({
  projectId,
  materials,
  crews,
  workers,
  open,
  onOpenChange,
  onSuccess,
}: {
  projectId: string;
  materials: Material[];
  crews: RecipientCrew[];
  workers: RecipientWorker[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const activeMaterials = materials.filter((m) => m.is_active);

  const [materialId, setMaterialId] = useState<string>(activeMaterials[0]?.id || "");
  const [quantity, setQuantity] = useState("");
  const [returnedByType, setReturnedByType] = useState<"crew" | "worker" | "general">("crew");
  const [crewId, setCrewId] = useState<string>(crews[0]?.id || "");
  const [workerId, setWorkerId] = useState<string>(workers[0]?.id || "");
  const [originalTxnId, setOriginalTxnId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issueReferences, setIssueReferences] = useState<ReturnReferenceIssue[]>([]);

  const targetMaterialId = materialId || activeMaterials[0]?.id || "";

  useEffect(() => {
    if (!open || !targetMaterialId) {
      return;
    }

    let cancelled = false;
    getReturnReferences(projectId, targetMaterialId)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.references) {
          setIssueReferences(res.references);
        } else {
          setIssueReferences([]);
        }
      })
      .catch(() => {
        if (!cancelled) setIssueReferences([]);
      });

    return () => {
      cancelled = true;
    };
  }, [open, projectId, targetMaterialId]);

  if (!open) return null;

  function handleClose() {
    if (!isSubmitting) {
      onOpenChange(false);
    }
  }

  const selectedMaterial = activeMaterials.find((m) => m.id === targetMaterialId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!targetMaterialId) {
      setError("Please select a material.");
      return;
    }

    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      setError("Quantity returned must be greater than zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await returnMaterial(projectId, {
        material_id: targetMaterialId,
        quantity: qty,
        contractor_crew_id: returnedByType === "crew" ? crewId || crews[0]?.id || null : null,
        worker_id: returnedByType === "worker" ? workerId || workers[0]?.id || null : null,
        original_transaction_id: originalTxnId || null,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to record material return.");
        return;
      }

      setQuantity("");
      setNotes("");
      setOriginalTxnId("");
      onOpenChange(false);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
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
            <h2 className="text-lg font-semibold text-foreground">Return Material to Store (Stock RETURN)</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Record unused or recovered materials returned back into site stock.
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
              Select Material <span className="text-red-500">*</span>
            </label>
            <select
              value={targetMaterialId}
              onChange={(e) => {
                setMaterialId(e.target.value);
                setOriginalTxnId("");
              }}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {activeMaterials.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.item_code}] {m.name} ({m.unit_of_measure})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">
              Quantity Returned {selectedMaterial ? `(${selectedMaterial.unit_of_measure})` : ""} <span className="text-red-500">*</span>
            </label>
            <Input
              type="number"
              step="0.0001"
              min="0.0001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          {/* Returned By */}
          <div className="space-y-2 border-t pt-3 dark:border-zinc-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Returned By
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="returnedByType"
                  checked={returnedByType === "crew"}
                  onChange={() => setReturnedByType("crew")}
                />
                <span>Contractor Crew</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="returnedByType"
                  checked={returnedByType === "worker"}
                  onChange={() => setReturnedByType("worker")}
                />
                <span>Individual Worker</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="returnedByType"
                  checked={returnedByType === "general"}
                  onChange={() => setReturnedByType("general")}
                />
                <span>Site Work General</span>
              </label>
            </div>

            {returnedByType === "crew" && crews.length > 0 && (
              <div className="pt-1">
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
              </div>
            )}

            {returnedByType === "worker" && workers.length > 0 && (
              <div className="pt-1">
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
              </div>
            )}
          </div>

          {/* Original Issue Reference */}
          {issueReferences.length > 0 && (
            <div className="border-t pt-3 dark:border-zinc-800">
              <label className="block text-xs font-medium mb-1 text-foreground">
                Reference Original Issue Transaction (Optional)
              </label>
              <select
                value={originalTxnId}
                onChange={(e) => setOriginalTxnId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm"
              >
                <option value="">-- No specific transaction reference --</option>
                {issueReferences.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.transaction_number} ({new Date(t.created_at).toLocaleDateString()}) — {t.quantity} issued
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">Reason for Return / Condition</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Unused leftover from slab concrete, bags intact..."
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
              disabled={isSubmitting || activeMaterials.length === 0}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isSubmitting ? "Processing..." : "Confirm Return"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
