import Link from "next/link";
import { getAdminDashboardData } from "./actions";
import { formatINR, formatDate } from "@/lib/admin-utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function BarChart({ data }: { data: { month: string; label: string; value: number; display: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-40 items-end gap-2">
      {data.map((d) => (
        <div key={d.month} className="group flex flex-1 flex-col items-center gap-1">
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-blue-600/80 transition-colors group-hover:bg-blue-600"
              style={{ height: `${Math.max(3, (d.value / max) * 100)}%` }}
              title={d.display}
            />
          </div>
          <span className="text-[10px] text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();
  const k = data.kpis;

  const orgChart = data.orgsByMonth.map((m) => ({
    month: m.month,
    label: MONTH_LABELS[Number(m.month.slice(5)) - 1],
    value: m.count,
    display: `${m.count} orgs`,
  }));

  const revenueChart = data.revenueByMonth.map((m) => ({
    month: m.month,
    label: MONTH_LABELS[Number(m.month.slice(5)) - 1],
    value: m.amount,
    display: formatINR(m.amount),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Super Admin Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Platform overview — organizations, trials, and billing
        </p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <KpiCard label="Total Orgs" value={k.total} />
        <KpiCard label="Active" value={k.active} />
        <KpiCard label="Suspended" value={k.suspended} />
        <KpiCard label="On Trial" value={k.onTrial} />
        <KpiCard label="Trials Expiring ≤ 7d" value={k.trialsExpiringSoon} />
        <KpiCard label="Overdue" value={k.overdue} />
        <KpiCard label="Revenue This Month" value={formatINR(k.monthlyRevenue)} />
        <KpiCard label="Revenue This Year" value={formatINR(k.yearlyRevenue)} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organizations Created</CardTitle>
            <CardDescription>Last 12 months</CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={orgChart} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Last 12 months, verified payments</CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={revenueChart} />
          </CardContent>
        </Card>
      </div>

      {/* Quick actions + recent orgs */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Link
              href="/dashboard/admin/builders/new"
              className="rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              New Builder (Onboard a Company)
            </Link>
            <Link
              href="/dashboard/admin/accounts"
              className="rounded-lg border px-4 py-2 text-center text-sm font-medium transition-colors hover:bg-muted"
            >
              Record a Payment
            </Link>
            <Link
              href="/dashboard/admin/subscriptions"
              className="rounded-lg border px-4 py-2 text-center text-sm font-medium transition-colors hover:bg-muted"
            >
              Review Subscriptions
            </Link>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Organizations</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {data.recentOrgs.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">
                No organizations yet.
              </p>
            )}
            {data.recentOrgs.map((org) => (
              <div key={org.id} className="flex items-center justify-between py-2.5">
                <div>
                  <Link
                    href={`/dashboard/admin/builders/${org.id}`}
                    className="text-sm font-medium hover:text-blue-600"
                  >
                    {org.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {org.plan} · created {formatDate(org.created_at)}
                  </p>
                </div>
                <Badge
                  variant={org.status === "active" ? "default" : "destructive"}
                >
                  {org.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}