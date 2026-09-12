"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { logMeasurement, updateMeasurementLog } from "./actions";
import type { BoqItem, BoqMeasurementLog } from "./types";

interface MeasurementLogDialogProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  boqItem?: BoqItem | null;
  logToEdit?: BoqMeasurementLog | null;
  onSuccess?: () => void;
}

function MeasurementLogDialogContent({
  onClose,
  projectId,
  boqItem,
  logToEdit,
  onSuccess,
}: Omit<MeasurementLogDialogProps, "isOpen">) {
  const targetItem = boqItem || logToEdit?.boq_item || null;
  const initialMeasured = logToEdit
    ? logToEdit.measured_quantity_to_date.toString()
    : boqItem?.current_progress?.measured_quantity_to_date !== undefined
    ? boqItem.current_progress.measured_quantity_to_date.toString()
    : "";

  const [measuredQuantity, setMeasuredQuantity] = useState(initialMeasured);
  const [note, setNote] = useState(logToEdit?.note ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agreedQty = targetItem?.agreed_quantity || 1;
  const parsedMeasured = parseFloat(measuredQuantity) || 0;
  const progressPct = ((parsedMeasured / agreedQty) * 100).toFixed(1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (parsedMeasured < 0) {
      setError("Measured quantity to date cannot be negative.");
      return;
    }

    setLoading(true);

    try {
      if (logToEdit) {
        const res = await updateMeasurementLog(
          projectId,
          logToEdit.id,
          parsedMeasured,
          note ? note.trim() : null
        );

        if (!res.success) {
          setError(res.error || "Failed to update measurement.");
          setLoading(false);
          return;
        }
      } else if (boqItem) {
        const res = await logMeasurement(
          projectId,
          boqItem.id,
          parsedMeasured,
          note ? note.trim() : null
        );

        if (!res.success) {
          setError(res.error || "Failed to log measurement.");
          setLoading(false);
          return;
        }
      }

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md border shadow-lg dark:border-zinc-800">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">
              {logToEdit ? "Edit Measurement Log" : "Log Site Measurement"}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose} disabled={loading} className="h-8 w-8 p-0">
              ✕
            </Button>
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
                {error}
              </div>
            )}

            {/* Target Item Overview */}
            {targetItem && (
              <div className="rounded-md border p-3 bg-muted/30 space-y-1.5 dark:border-zinc-800">
                <div className="flex items-center justify-between font-medium">
                  <span className="text-muted-foreground">BOQ Item #{targetItem.item_number}:</span>
                  <span className="text-foreground font-semibold line-clamp-1">{targetItem.description}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Agreed Target Quantity:</span>
                  <span className="font-mono font-medium text-foreground">
                    {targetItem.agreed_quantity} {targetItem.unit}
                  </span>
                </div>
                {boqItem?.current_progress && (
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Previous Logged Progress:</span>
                    <span className="font-mono font-medium text-foreground">
                      {boqItem.current_progress.measured_quantity_to_date} {targetItem.unit}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Crucial Cumulative Explanation Callout */}
            <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-400">
              <span className="font-semibold">Cumulative Snapshot:</span> Enter the total quantity completed up to now (&quot;to date&quot;), not today&apos;s delta increment.
            </div>

            {/* Measured Quantity To Date */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Total Measured Quantity To Date ({targetItem?.unit || "units"}) <span className="text-destructive">*</span>
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={measuredQuantity}
                onChange={(e) => setMeasuredQuantity(e.target.value)}
                placeholder="0.00"
                required
                className="h-8 text-xs font-mono"
              />
            </div>

            {/* Live Progress Indicator */}
            <div className="rounded-md bg-muted/50 p-2.5 flex items-center justify-between dark:border dark:border-zinc-800">
              <span className="text-xs text-muted-foreground">Cumulative Completion:</span>
              <span className={`text-xs font-bold font-mono ${parseFloat(progressPct) >= 100 ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
                {progressPct}% ({parsedMeasured} / {agreedQty} {targetItem?.unit})
              </span>
            </div>

            {/* Note / Remarks */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Note / Measurement Remarks (Optional)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Measured 2nd floor grid A-C columns casting completed"
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading} className="h-8 text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={loading} className="h-8 text-xs">
                {loading ? "Recording..." : logToEdit ? "Update Measurement" : "Record Measurement"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

export function MeasurementLogDialog(props: MeasurementLogDialogProps) {
  if (!props.isOpen) return null;
  return (
    <MeasurementLogDialogContent
      key={props.logToEdit?.id ?? (props.boqItem?.id ?? "new")}
      {...props}
    />
  );
}

