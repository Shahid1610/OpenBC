"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recordClientPayment } from "./actions";
import type { ClientPaymentMethod } from "./types";

interface ClientPaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  onSuccess?: () => void;
}

const METHOD_OPTIONS: Array<{ value: ClientPaymentMethod; label: string }> = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "other", label: "Other" },
];

export function ClientPaymentDialog({
  isOpen,
  onClose,
  projectId,
  onSuccess,
}: ClientPaymentDialogProps) {
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [method, setMethod] = useState<ClientPaymentMethod | "">("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (!amount.trim() || isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid payment amount greater than zero.");
      return;
    }
    if (!method) {
      setError("Please select a payment method.");
      return;
    }

    setLoading(true);
    try {
      const result = await recordClientPayment(projectId, {
        amount: parsedAmount,
        payment_date: paymentDate,
        method,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
      });

      if (!result.success) {
        setError(result.error || "Failed to record client payment.");
        setLoading(false);
        return;
      }

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record client payment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <Card className="w-full max-w-lg border-zinc-200 dark:border-zinc-800 shadow-xl">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <CardTitle className="text-base font-semibold text-foreground">
            Record Client Payment
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Log payments received from the client toward this project&apos;s billed amount.
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/15 p-2.5 text-xs text-destructive">
                {error}
              </div>
            )}

            {/* Amount */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Amount (₹) <span className="text-destructive">*</span>
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 50000.00"
                required
                className="h-8 text-xs"
              />
            </div>

            {/* Date & Method */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Payment Date <span className="text-destructive">*</span>
                </label>
                <Input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Payment Method <span className="text-destructive">*</span>
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as ClientPaymentMethod)}
                  required
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="" className="bg-background text-foreground">
                    Select method
                  </option>
                  {METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-background text-foreground">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Reference */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Reference / UTR / Cheque No. (Optional)
              </label>
              <Input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. UTR123456, CHQ-0456"
                className="h-8 text-xs"
              />
            </div>

            {/* Note */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Note (Optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any remarks about this payment"
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              />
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
              <Button type="submit" size="sm" disabled={loading} className="h-8 text-xs">
                {loading ? "Recording..." : "Record Payment"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}