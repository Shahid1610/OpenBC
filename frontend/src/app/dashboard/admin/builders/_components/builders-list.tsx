"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { derivedStatus, formatINR, formatDate } from "@/lib/admin-utils";
import type { OrgBuildersRow } from "../../actions";
import { setOrgStatus } from "../../actions";
import { StatusBadge } from "../../_components/status-badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const ORG_FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
] as const;

const SUB_FILTERS = [
  { value: "all", label: "Any subscription" },
  { value: "active", label: "Active" },
  { value: "trial", label: "Trial" },
  { value: "expiring", label: "Expiring soon" },
  { value: "grace", label: "Grace period" },
  { value: "overdue", label: "Overdue" },
  { value: "expired", label: "Expired" },
  { value: "pending", label: "Pending" },
] as const;

export function BuildersList({ rows }: { rows: OrgBuildersRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState<string>("all");
  const [subFilter, setSubFilter] = useState<string>("all");
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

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
        orgStatus: r.org.status,
      })),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((e) => {
      if (orgFilter !== "all" && e.orgStatus !== orgFilter) return false;
      if (subFilter !== "all" && e.sub.status !== subFilter) return false;
      if (!q) return true;
      return (
        e.row.org.name.toLowerCase().includes(q) ||
        (e.row.org.contact_email ?? "").toLowerCase().includes(q) ||
        (e.row.org.contact_phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [enriched, query, orgFilter, subFilter]);

  function runSetStatus(orgId: string, name: string, status: "active" | "suspended") {
    setActionError(null);
    startTransition(async () => {
      const res = await setOrgStatus(orgId, status);
      if (!res.success) setActionError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Input
            type="search"
            placeholder="Search by company, email or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="max-w-xs"
          />
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            {ORG_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <select
            value={subFilter}
            onChange={(e) => setSubFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            {SUB_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <span className="ml-auto text-sm text-muted-foreground">
            {filtered.length} of {rows.length} orgs
          </span>
        </CardContent>
      </Card>

      {actionError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
          {actionError}
        </p>
      )}

      <Card>
        <CardContent className="space-y-0 divide-y px-0">
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No organizations match your filters.
            </p>
          )}
          {filtered.map(({ row, sub, orgStatus }) => (
            <div key={row.org.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/admin/builders/${row.org.id}`}
                    className="truncate text-sm font-medium hover:text-blue-600"
                  >
                    {row.org.name}
                  </Link>
                  <StatusBadge status={sub.status} label={sub.label} />
                  {orgStatus === "suspended" && (
                    <StatusBadge status="suspended" label="Suspended" />
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {row.subscription?.plan_name ?? "No plan"} ·{" "}
                  {row.subscription
                    ? formatINR(row.subscription.amount)
                    : "—"}{" "}
                  {row.subscription ? `/${row.subscription.billing_cycle === "yearly" ? "yr" : "mo"}` : ""} ·{" "}
                  {row.enabledModules.length} modules · {row.staffCount} staff ·{" "}
                  {row.projectsCount} projects · since {formatDate(row.org.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/admin/builders/${row.org.id}`}
                  className="rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
                >
                  View
                </Link>
                {orgStatus === "active" ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => runSetStatus(row.org.id, row.org.name, "suspended")}
                  >
                    Suspend
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() => runSetStatus(row.org.id, row.org.name, "active")}
                  >
                    Reactivate
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}