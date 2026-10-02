"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { derivedStatus, formatINR, formatDate, todayISO } from "@/lib/admin-utils";
import type { OrgBuildersRow } from "../actions";
import { StatusBadge } from "../_components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const STATUS_FILTERS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "trial", label: "Trial" },
  { value: "expiring", label: "Expiring soon" },
  { value: "grace", label: "Grace period" },
  { value: "overdue", label: "Overdue" },
  { value: "expired", label: "Expired" },
  { value: "pending", label: "Pending" },
] as const;

export function SubscriptionsList({ rows }: { rows: OrgBuildersRow[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const enriched = useMemo(
    () =>
      rows.map((r) => ({
        row: r,
        sub: derivedStatus({
          payment_status: r.subscription?.payment_status ?? "pending",
          trial_ends: r.subscription?.trial_ends,
          next_billing_date: r.subscription?.next_billing_date,
          payment: r.payment,
        }),
      })),
    [rows]
  );

  const today = todayISO();
  const sorted = useMemo(
    () =>
      [...enriched].sort((a, b) => {
        if (a.sub.status === "expired" && b.sub.status !== "expired") return -1;
        if (a.sub.status !== "expired" && b.sub.status === "expired") return 1;
        const aEnd = a.row.subscription?.trial_ends ?? a.row.subscription?.next_billing_date ?? "9999";
        const bEnd = b.row.subscription?.trial_ends ?? b.row.subscription?.next_billing_date ?? "9999";
        return aEnd < bEnd ? -1 : 1;
      }),
    [enriched]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((e) => {
      if (statusFilter !== "all" && e.sub.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.row.org.name.toLowerCase().includes(q) ||
        (e.row.subscription?.plan_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [sorted, query, statusFilter]);

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Input
            type="search"
            placeholder="Search company or plan…"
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
            {filtered.length} of {rows.length}
          </span>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y px-0">
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No subscriptions match.
            </p>
          )}
          {filtered.map(({ row, sub }) => {
            const s = row.subscription;
            return (
              <div key={row.org.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dashboard/admin/builders/${row.org.id}`}
                    className="text-sm font-medium hover:text-blue-600"
                  >
                    {row.org.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {s?.plan_name ?? "No plan"} · {s ? formatINR(s.amount) : "—"} /{" "}
                    {s?.billing_cycle === "yearly" ? "yr" : "mo"}
                    {s?.trial_ends && today <= s.trial_ends
                      ? ` · trial ends ${formatDate(s.trial_ends)}`
                      : ""}
                    {s?.next_billing_date ? ` · next ${formatDate(s.next_billing_date)}` : ""}
                  </p>
                </div>
                <StatusBadge status={sub.status} label={sub.label} />
                <Link
                  href={`/dashboard/admin/builders/${row.org.id}`}
                  className="rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
                >
                  Manage
                </Link>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}