"use client";

import { useState, useEffect } from "react";
import { IconX, IconTag, IconPackage } from "@tabler/icons-react";
import type { BoqItem } from "./types";
import { logMeasurement, updateMeasurementLog } from "./actions";

interface MeasurementLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  item: BoqItem;
  mode: "add" | "edit";
  existingLog?: {
    id: string;
    quantity_delta: number;
    note: string | null;
  } | null;
  measuredQuantity: number;
  onSuccess: () => void;
}

export function MeasurementLogDialog({
  open,
  onOpenChange,
  projectId,
  item,
  mode,
  existingLog,
  measuredQuantity,
  onSuccess,
}: MeasurementLogDialogProps) {
  const isWork = item.item_type === "work";
  const remaining = Math.max(0, item.agreed_quantity - measuredQuantity);

  const [delta, setDelta] = useState<string>(
    existingLog?.quantity_delta?.toString() ?? ""
  );
  const [note, setNote] = useState(existingLog?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDelta(existingLog?.quantity_delta?.toString() ?? "");
      setNote(existingLog?.note ?? "");
      setError(null);
    }
  }, [open, existingLog]);

  if (!open) return null;

  const parsedDelta = parseFloat(delta);
  const validDelta = !isNaN(parsedDelta) && parsedDelta > 0;
  const newMeasured = measuredQuantity + (validDelta ? parsedDelta : 0);
  const newPct =
    item.agreed_quantity > 0
      ? Math.round((newMeasured / item.agreed_quantity) * 1000) / 10
      : 0;
  const newRemaining = Math.max(0, item.agreed_quantity - newMeasured);

  async function handleSubmit() {
    if (!validDelta) return;
    setSaving(true);
    setError(null);

    const result =
      mode === "add"
        ? await logMeasurement(projectId, {
            boq_item_id: item.id,
            quantity_delta: parsedDelta,
            note: note || undefined,
          })
        : await updateMeasurementLog(projectId, existingLog!.id, {
            quantity_delta: parsedDelta,
            note: note || undefined,
          });

    setSaving(false);
    if (result.success) {
      onOpenChange(false);
      onSuccess();
    } else {
      setError(result.error ?? "Something went wrong.");
    }
  }

  const Icon = isWork ? IconTag : IconPackage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-lg dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4 dark:border-zinc-800">
          <div>
            <h3 className="text-lg font-semibold">
              {isWork ? "Log Work Done" : "Log Material Used"} — {item.description}
            </h3>
            <p className="text-xs text-muted-foreground">
              {item.unit}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {/* Stats row */}
          <div className="mb-5 grid grid-cols-3 gap-3">
            <StatBox
              label="Agreed Qty"
              value={`${item.agreed_quantity.toLocaleString("en-IN")} ${item.unit}`}
            />
            <StatBox
              label={isWork ? "Measured to Date" : "Used to Date"}
              value={`${measuredQuantity.toLocaleString("en-IN")} ${item.unit}`}
            />
            <StatBox
              label={isWork ? "% Complete" : "Remaining"}
              value={
                isWork
                  ? `${item.agreed_quantity > 0 ? Math.round((measuredQuantity / item.agreed_quantity) * 100) : 0}%`
                  : `${remaining.toLocaleString("en-IN")} ${item.unit}`
              }
            />
          </div>

          {/* Quantity input */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">
              {isWork ? "Quantity measured" : "Quantity used"} in this entry ({item.unit})
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder="0"
            />
          </div>

          {/* Note input */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">
              Note <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder="Optional note"
            />
          </div>

          {/* Live preview */}
          <div className="rounded-lg bg-slate-50 px-4 py-3 dark:bg-zinc-800/50">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                After this entry:{" "}
                <span className="font-medium text-foreground">
                  {newPct}%
                </span>{" "}
                of agreed {isWork ? "" : "used"}
              </span>
              <span className="font-medium tabular-nums text-foreground">
                {isWork
                  ? `${newMeasured.toLocaleString("en-IN")} / ${item.agreed_quantity.toLocaleString("en-IN")} ${item.unit}`
                  : `${validDelta ? parsedDelta.toLocaleString("en-IN") : "0"} used · ${newRemaining.toLocaleString("en-IN")} left`}
              </span>
            </div>
          </div>

          {error && (
            <p className="mt-3 text-sm text-red-600">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t px-6 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!validDelta || saving}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon className="h-4 w-4" />
            {saving
              ? "Saving…"
              : mode === "add"
                ? isWork
                  ? "+ Log Entry"
                  : "+ Log Usage"
                : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}
