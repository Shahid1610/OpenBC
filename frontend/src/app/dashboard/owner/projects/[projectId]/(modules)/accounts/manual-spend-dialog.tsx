"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recordManualSpend } from "./actions";
import type { ProfitLine } from "./types";

interface ManualSpendDialogProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  boqItems: ProfitLine[];
  preselectedBoqItemId?: string | null;
  onSuccess?: () => void;
}

function ManualSpendDialogContent({
  onClose,
  projectId,
  boqItems,
  preselectedBoqItemId,
  onSuccess,
}: Omit<ManualSpendDialogProps, "isOpen">) {
  const [boqItemId, setBoqItemId] = useState<string>(
    preselectedBoqItemId || (boqItems.length > 0 ? boqItems[0].boq_item_id : "")
  );
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItem = boqItems.find((item) => item.boq_item_id === boqItemId);
  const parsedAmount = parseFloat(amount) || 0;
  const isReversal = parsedAmount < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!boqItemId) {
      setError("Please select a BOQ line item.");
      return;
    }

    if (!amount.trim() || parsedAmount === 0) {
      setError("Please enter a valid non-zero amount.");
      return;
    }

    setLoading(true);
    try {
      const result = await recordManualSpend(projectId, {
        boq_item_id: boqItemId,
        amount: parsedAmount,
        note: note.trim() || null,
        entry_date: entryDate,
      });

      if (!result.success) {
        setError(result.error || "Failed to record spend entry.");
        setLoading(false);
        return;
      }

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record spend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <Card className="w-full max-w-lg border-zinc-200 dark:border-zinc-800 shadow-xl">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <CardTitle className="text-base font-semibold text-foreground">
            Record Manual Spend
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Post an expenditure or signed correction against a project BOQ budget line.
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/15 p-2.5 text-xs text-destructive">
                {error}
              </div>
            )}

            {/* BOQ Line Selection */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Target BOQ Item (Budget Line) <span className="text-destructive">*</span>
              </label>
              {boqItems.length === 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  No BOQ items exist yet in this project. Create BOQ items first to establish budget lines.
                </p>
              ) : (
                <select
                  value={boqItemId}
                  onChange={(e) => setBoqItemId(e.target.value)}
                  required
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  {boqItems.map((item) => (
                    <option key={item.boq_item_id} value={item.boq_item_id} className="bg-background text-foreground">
                      #{item.item_number} — {item.description} (Billed: ₹{item.billed.toLocaleString()}) [{item.kind ?? "work"}]
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Selected item summary pill */}
            {selectedItem && (
              <div className="rounded-md bg-muted/50 p-2.5 space-y-1 border border-zinc-100 dark:border-zinc-800">
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Kind: <strong className="text-foreground capitalize">{selectedItem.kind ?? "work"}</strong></span>
                  <span>Agreed Qty: <strong className="text-foreground">{selectedItem.agreed_quantity} {selectedItem.unit}</strong></span>
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Contract Rate: <strong className="text-foreground">₹{selectedItem.rate.toLocaleString()}/{selectedItem.unit}</strong></span>
                  <span>Total Billed: <strong className="text-foreground">₹{selectedItem.billed.toLocaleString()}</strong></span>
                </div>
              </div>
            )}

            {/* Amount & Entry Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Amount (₹) <span className="text-destructive">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 5000.00 or -500.00"
                  required
                  className="h-8 text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  {isReversal ? (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      Negative amount: will post as a signed ledger correction / reversal.
                    </span>
                  ) : (
                    "Positive amount = spend. Negative = reversal/correction."
                  )}
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Date of Spend <span className="text-destructive">*</span>
                </label>
                <Input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Note / Memo */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Description / Memo (Optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Urgent concrete slump test fees, expedited courier charge, or reversal of double entry"
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              />
            </div>

            {/* Append-only Ledger Notice */}
            <div className="rounded-md bg-blue-50/60 dark:bg-blue-950/30 p-2 text-[11px] text-blue-700 dark:text-blue-300">
              <strong>Append-only audit policy:</strong> Once recorded, spend entries cannot be edited or deleted. Corrections are handled by entering a signed negative entry.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={loading}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={loading || boqItems.length === 0}
                className="h-8 text-xs"
              >
                {loading ? "Recording..." : isReversal ? "Post Reversal" : "Record Spend"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

export function ManualSpendDialog(props: ManualSpendDialogProps) {
  if (!props.isOpen) return null;
  return (
    <ManualSpendDialogContent
      key={props.preselectedBoqItemId ?? "new-spend"}
      {...props}
    />
  );
}