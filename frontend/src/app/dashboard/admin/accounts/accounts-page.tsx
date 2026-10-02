"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatINR, formatDate, todayISO } from "@/lib/admin-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RecordPaymentForm } from "../_components/subscription-forms";

const STATUS_FILTERS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "submitted", label: "Submitted" },
  { value: "overdue", label: "Overdue" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
] as const;

type AccountOrgRow = {
  org: {
    id: string;
    name: string;
    status: "active" | "suspended";
    contact_email: string | null;
    contact_phone: string | null;
    registered_address: string | null;
    created_at: string;
  };
  subscription: {
    id: string;
    plan_name: string;
    amount: number;
    billing_cycle: string;
  } | null;
  payments: {
    id: string;
    billing_period_start: string;
    billing_period_end: string;
    amount: number;
    due_date: string;
    grace_until: string;
    status: string;
    paid_at: string | null;
    payment_reference: string | null;
  }[];
};

export function AccountsPage({ rows }: { rows: AccountOrgRow[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [openOrg, setOpenOrg] = useState<string | null>(null);

  const allPayments = useMemo(() => {
    const list: {
      orgId: string;
      orgName: string;
      expectedAmount: number;
      payment: (typeof rows)[number]["payments"][number];
    }[] = [];
    for (const r of rows) {
      for (const p of r.payments) {
        list.push({
          orgId: r.org.id,
          orgName: r.org.name,
          expectedAmount: Number(r.subscription?.amount ?? p.amount),
          payment: p,
        });
      }
    }
    return list.sort((a, b) => (a.payment.due_date < b.payment.due_date ? -1 : 1));
  }, [rows]);

  const today = todayISO();
  const overdueSum = useMemo(
    () =>
      allPayments
        .filter((p) => p.payment.status === "overdue" && p.payment.grace_until < today)
        .reduce((s, p) => s + Number(p.payment.amount), 0),
    [allPayments, today]
  );
  const pendingSum = useMemo(
    () =>
      allPayments
        .filter((p) => ["pending", "submitted", "overdue"].includes(p.payment.status))
        .reduce((s, p) => s + Number(p.payment.amount), 0),
    [allPayments]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPayments.filter((p) => {
      if (statusFilter !== "all" && p.payment.status !== statusFilter) return false;
      if (!q) return true;
      return p.orgName.toLowerCase().includes(q);
    });
  }, [allPayments, query, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Open / unpaid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatINR(pendingSum)}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Past grace period (frozen)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatINR(overdueSum)}</p>
          </CardContent>
        </Card>
      </div>

      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Input
            type="search"
            placeholder="Search company…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <span className="ml-auto text-sm text-muted-foreground">
            {filtered.length} periods
          </span>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y px-0">
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No billing periods match.
            </p>
          )}
          {filtered.map(({ orgId, orgName, expectedAmount, payment }) => (
            <div key={payment.id} className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dashboard/admin/builders/${orgId}`}
                    className="text-sm font-medium hover:text-blue-600"
                  >
                    {orgName}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(payment.billing_period_start)} → {formatDate(payment.billing_period_end)}{" "}
                    · due {formatDate(payment.due_date)}
                    {payment.payment_reference ? ` · ${payment.payment_reference}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatINR(payment.amount)}</p>
                  <p className="text-xs capitalize text-muted-foreground">{payment.status}</p>
                </div>
                {payment.status === "verified" ? (
                  <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {payment.paid_at ? `Paid ${formatDate(payment.paid_at)}` : "Verified"}
                  </span>
                ) : (
                  <button
                    onClick={() => setOpenOrg(openOrg === orgId ? null : orgId)}
                    className="rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    {openOrg === orgId ? "Close" : "Record payment"}
                  </button>
                )}
              </div>
              {openOrg === orgId && (
                <RecordPaymentForm orgId={orgId} orgName={orgName} expectedAmount={expectedAmount} />
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}