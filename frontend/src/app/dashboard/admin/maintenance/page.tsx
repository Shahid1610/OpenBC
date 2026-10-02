import { fetchMaintenanceStats } from "../actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatBytes } from "@/lib/admin-utils";

export default async function AdminMaintenancePage() {
  const stats = await fetchMaintenanceStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Maintenance</h1>
        <p className="mt-1 text-muted-foreground">
          Platform health and resource usage. Uptime / latency are placeholders until
          monitoring is connected.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total DB size" value={formatBytes(stats.dbSizeBytes)} />
        <StatCard label="Total users" value={stats.totalUsers} />
        <StatCard
          label="Storage (files)"
          value={formatBytes(stats.orgStorageUsedBytes)}
        />
        <StatCard label="Uptime (last 30d)" value="—" hint="Monitoring pending" />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Storage</CardTitle>
            <CardDescription>Best-effort file storage usage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">Database (all Postgres databases)</span>
              <span className="font-medium">{formatBytes(stats.dbSizeBytes)}</span>
            </p>
            <p className="flex justify-between py-1.5">
              <span className="text-muted-foreground">File storage (buckets)</span>
              <span className="font-medium">{formatBytes(stats.orgStorageUsedBytes)}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Health</CardTitle>
            <CardDescription>Placeholders until monitoring probes are added</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="flex justify-between border-b py-1.5">
              <span className="text-muted-foreground">API latency (p95)</span>
              <span className="font-medium">—</span>
            </p>
            <p className="flex justify-between py-1.5">
              <span className="text-muted-foreground">Latest deploy</span>
              <span className="font-medium">—</span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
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