"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordPayment, extendSubscription, renewSubscription, changePlan } from "../actions";
import { formatINR } from "@/lib/admin-utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function RecordPaymentForm({
  orgId,
  orgName,
  expectedAmount,
}: {
  orgId: string;
  orgName: string;
  expectedAmount: number;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(expectedAmount || 0);
  const [method, setMethod] = useState<"upi" | "bank_transfer" | "card" | "payment_gateway">("upi");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await recordPayment({
        orgId,
        amount,
        method,
        reference,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setReference("");
      router.refresh();
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Record Payment</CardTitle>
        <CardDescription>
          Mark the current billing period as paid for {orgName}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
            {error}
          </p>
        )}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Amount</span>
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            placeholder={formatINR(expectedAmount)}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Payment method</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
            className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
            <option value="payment_gateway">Payment Gateway</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Reference / UPI txn id</span>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Optional"
          />
        </label>
        <Button onClick={submit} disabled={isPending} className="w-full">
          {isPending ? "Recording…" : "Record Payment"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function ExtendSubscriptionForm({
  orgId,
  currentUntil,
}: {
  orgId: string;
  currentUntil: string | null;
}) {
  const router = useRouter();
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await extendSubscription(orgId, days, reason);
      if (!res.success) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Extend Subscription</CardTitle>
        <CardDescription>
          Current period {currentUntil ? `ends ${currentUntil}` : "is not set"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
            {error}
          </p>
        )}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Extra days</span>
          <Input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Reason</span>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional — appears in the audit log"
          />
        </label>
        <Button onClick={submit} disabled={isPending} className="w-full" variant="outline">
          {isPending ? "Extending…" : "Extend"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function RenewSubscriptionForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await renewSubscription(orgId);
      if (!res.success) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Renew (Paid)</CardTitle>
        <CardDescription>
          Close the current period and open a fresh billing period from today.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
            {error}
          </p>
        )}
        <Button onClick={submit} disabled={isPending} className="w-full" variant="outline">
          {isPending ? "Renewing…" : "Renew / New Billing Period"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function ChangePlanForm({
  orgId,
  plans,
  currentPlanId,
}: {
  orgId: string;
  plans: { id: string; name: string }[];
  currentPlanId: string | null;
}) {
  const router = useRouter();
  const [planId, setPlanId] = useState(currentPlanId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    if (!planId) return setError("Select a plan.");
    startTransition(async () => {
      const res = await changePlan(orgId, planId);
      if (!res.success) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Change Plan</CardTitle>
        <CardDescription>Swap this company&apos;s subscription plan.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
            {error}
          </p>
        )}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Plan</span>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            <option value="" disabled>
              Choose a plan
            </option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={submit} disabled={isPending || !planId} className="w-full" variant="outline">
          {isPending ? "Changing…" : "Change Plan"}
        </Button>
      </CardContent>
    </Card>
  );
}