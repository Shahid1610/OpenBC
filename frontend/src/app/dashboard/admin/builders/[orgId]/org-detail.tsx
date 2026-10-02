"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { OrgDetail } from "../../actions";
import { setOrgStatus, toggleOrgModule } from "../../actions";
import { derivedStatus, formatINR, formatDate, formatDateTime } from "@/lib/admin-utils";
import { StatusBadge } from "../../_components/status-badge";
import {
  RecordPaymentForm,
  ExtendSubscriptionForm,
  RenewSubscriptionForm,
  ChangePlanForm,
} from "../../_components/subscription-forms";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function OrgDetail({
  detail,
  plans,
}: {
  detail: OrgDetail;
  plans: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [showRecord, setShowRecord] = useState(false);
  const [showExtend, setShowExtend] = useState(false);
  const [showRenew, setShowRenew] = useState(false);
  const [showChangePlan, setShowChangePlan] = useState(false);
  const [openModule, setOpenModule] = useState<string | null>(null);

  const { org, subscription, owners, memberCount } = detail;
  const subStatus = derivedStatus({
    payment_status: subscription?.payment_status ?? "pending",
    trial_ends: subscription?.trial_ends,
    next_billing_date: subscription?.next_billing_date,
  });

  function runSetStatus(status: "active" | "suspended") {
    setActionError(null);
    startTransition(async () => {
      const res = await setOrgStatus(org.id, status);
      if (!res.success) return setActionError(res.error);
      router.refresh();
    });
  }

  function runToggleModule(key: string, enabled: boolean) {
    setOpenModule(key);
    setActionError(null);
    startTransition(async () => {
      const res = await toggleOrgModule(org.id, key, enabled);
      setOpenModule(null);
      if (!res.success) return setActionError(res.error);
      router.refresh();
    });
  }

  const openPayment = detail.payments.find(
    (p) => p.status !== "verified" && p.status !== "rejected"
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{org.name}</h1>
            <StatusBadge
              status={org.status === "suspended" ? "suspended" : "active"}
              label={org.status === "suspended" ? "Suspended" : "Active"}
            />
            <StatusBadge status={subStatus.status} label={subStatus.label} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {[org.contact_email, org.contact_phone, org.registered_address]
              .filter(Boolean)
              .join(" · ") || "No contact details"}{" "}
            · created {formatDate(org.created_at)}
          </p>
        </div>
        {org.status === "active" ? (
          <Button variant="destructive" disabled={isPending} onClick={() => runSetStatus("suspended")}>
            Suspend
          </Button>
        ) : (
          <Button disabled={isPending} onClick={() => runSetStatus("active")}>
            Reactivate
          </Button>
        )}
      </div>

      {actionError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
          {actionError}
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Staff accounts" value={memberCount} />
        <StatCard label="Projects" value={detail.projects.length} />
        <StatCard label="Modules enabled" value={detail.enabledModules.filter((m) => m.enabled).length} />
        <StatCard
          label="Next billing"
          value={subscription?.next_billing_date ? formatDate(subscription.next_billing_date) : "—"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Subscription */}
        <Card>
          <CardHeader>
            <CardTitle>Subscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {subscription ? (
              <>
                <dl className="space-y-1.5">
                  <DetailRow k="Plan" v={subscription.plan_name} />
                  <DetailRow
                    k="Amount"
                    v={`${formatINR(subscription.amount)} / ${subscription.billing_cycle === "yearly" ? "yr" : "mo"}`}
                  />
                  <DetailRow k="Status" v={subStatus.label} />
                  <DetailRow
                    k="Trial"
                    v={
                      subscription.trial_started
                        ? `${formatDate(subscription.trial_started)} → ${subscription.trial_ends ? formatDate(subscription.trial_ends) : "—"}`
                        : "—"
                    }
                  />
                  <DetailRow
                    k="Paid through"
                    v={subscription.next_billing_date ? formatDate(subscription.next_billing_date) : "—"}
                  />
                </dl>
              </>
            ) : (
              <p className="text-muted-foreground">No subscription yet.</p>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" onClick={() => setShowRecord((v) => !v)}>
                Record payment
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowExtend((v) => !v)}>
                Extend
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowRenew((v) => !v)}>
                Renew
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowChangePlan((v) => !v)}>
                Change plan
              </Button>
            </div>
            {showRecord && (
              <div className="pt-3">
                <RecordPaymentForm
                  orgId={org.id}
                  orgName={org.name}
                  expectedAmount={Number(subscription?.amount ?? 0)}
                />
              </div>
            )}
            {showExtend && (
              <div className="pt-3">
                <ExtendSubscriptionForm orgId={org.id} currentUntil={subscription?.trial_ends ?? null} />
              </div>
            )}
            {showRenew && (
              <div className="pt-3">
                <RenewSubscriptionForm orgId={org.id} />
              </div>
            )}
            {showChangePlan && (
              <div className="pt-3">
                <ChangePlanForm
                  orgId={org.id}
                  plans={plans}
                  currentPlanId={subscription?.plan_id ?? null}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Owners */}
        <Card>
          <CardHeader>
            <CardTitle>Owners</CardTitle>
            <CardDescription>Primary login accounts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {owners.length === 0 && <p className="text-muted-foreground">No owner linked.</p>}
            {owners.map((o) => (
              <div key={o.id} className="rounded-lg border p-3">
                <p className="font-medium">{o.full_name || "—"}</p>
                <p className="text-xs text-muted-foreground">{o.email}</p>
                {o.phone && <p className="text-xs text-muted-foreground">{o.phone}</p>}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Projects */}
        <Card>
          <CardHeader>
            <CardTitle>Projects ({detail.projects.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {detail.projects.length === 0 && (
              <p className="text-muted-foreground">No projects yet.</p>
            )}
            {detail.projects.slice(0, 8).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.location ?? "No location"} · {p.status.replace(/_/g, " ")}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Modules */}
      <Card>
        <CardHeader>
          <CardTitle>ERP Modules</CardTitle>
          <CardDescription>Toggle access per module for this company.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {detail.enabledModules.map((m) => (
            <button
              key={m.key}
              type="button"
              disabled={openModule === m.key}
              onClick={() => runToggleModule(m.key, !m.enabled)}
              className="flex items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors hover:border-foreground/30"
            >
              <span>
                <span className="block text-sm font-medium">{m.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {m.scope === "project" ? "Project module" : "ERP module"}
                  {m.is_addon ? " · add-on" : ""}
                </span>
              </span>
              <span
                className={
                  m.enabled
                    ? "rounded-full bg-emerald-600/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                    : "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                }
              >
                {m.enabled ? "Enabled" : "Disabled"}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Billing */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Billing Periods</CardTitle>
            <CardDescription>Invoice cycles and their status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {detail.payments.length === 0 && (
              <p className="text-sm text-muted-foreground">No billing periods.</p>
            )}
            {detail.payments.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <div>
                  <p className="font-medium">
                    {formatDate(p.billing_period_start)} → {formatDate(p.billing_period_end)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Due {formatDate(p.due_date)} · grace until {formatDate(p.grace_until)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatINR(p.amount)}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {p.status === "overdue" && openPayment?.id === p.id ? "overdue" : p.status}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {detail.paymentHistory.length === 0 && (
              <p className="text-sm text-muted-foreground">No payments recorded.</p>
            )}
            {detail.paymentHistory.slice(0, 6).map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <div>
                  <p className="font-medium">
                    {formatINR(h.amount)} via {h.payment_method.replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {h.paid_at ? formatDateTime(h.paid_at) : "—"}
                    {h.upi_transaction_id ? ` · ${h.upi_transaction_id}` : ""}
                  </p>
                </div>
                <StatusBadge
                  status={h.payment_status === "rejected" ? "expired" : "active"}
                  label={h.payment_status === "rejected" ? "Rejected" : "Paid"}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Audit + Backups */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Audit Log</CardTitle>
            <CardDescription>
              <Link href="/dashboard/admin/audit-logs" className="hover:text-blue-600">
                View full audit logs
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {detail.recentAudit.length === 0 && (
              <p className="text-sm text-muted-foreground">No audit entries.</p>
            )}
            {detail.recentAudit.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                <p className="truncate">
                  <span className="font-medium">{a.action.replace(/_/g, " ")}</span>{" "}
                  <span className="text-muted-foreground">
                    {a.entity_type ? `(${a.entity_type.replace(/_/g, " ")})` : ""}
                  </span>
                </p>
                <p className="shrink-0 text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Backups</CardTitle>
            <CardDescription>Latest backup records for this organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {detail.recentBackups.length === 0 && (
              <p className="text-sm text-muted-foreground">No backups yet.</p>
            )}
            {detail.recentBackups.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
                <p className="font-medium">{b.status}</p>
                <p className="shrink-0 text-xs text-muted-foreground">
                  {b.started_at ? formatDateTime(b.started_at) : "—"}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function DetailRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}