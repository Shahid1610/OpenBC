"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BackupRecordRow, PlatformSettingsRow } from "../actions";
import { triggerBackup } from "../actions";
import { formatBytes, formatDateTime } from "@/lib/admin-utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function BackupPanel({
  records,
  settings,
}: {
  records: BackupRecordRow[];
  settings: PlatformSettingsRow | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const lastGlobal = records.find((r) => r.scope === "global") ?? null;
  const completed = records.filter((r) => r.status === "completed").length;
  const failed = records.filter((r) => r.status === "failed").length;

  const recordLabel = useMemo(() => {
    const map = new Map<string, string>();
    return function label(id: string | null): string {
      if (!id) return "—";
      return map.get(id) ?? "Org";
    };
  }, []);

  function runBackup() {
    setError(null);
    startTransition(async () => {
      const res = await triggerBackup("global", null, note);
      if (!res.success) return setError(res.error);
      setNote("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold capitalize">
              {settings?.backup_schedule ?? "—"}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Retention</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{settings?.backup_retention_days ?? "—"} days</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Last global</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold capitalize">
              {lastGlobal ? formatDateTime(lastGlobal.started_at ?? "") : "Never"}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Completed / Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">
              {completed} / {failed}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Trigger a backup</CardTitle>
          <CardDescription>
            Records a backup request. The dump/restore engine is a later phase, so this
            creates a pending record rather than a real archive.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
              {error}
            </p>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Note (optional)</span>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Manual snapshot before onboarding"
            />
          </label>
          <Button onClick={runBackup} disabled={isPending}>
            {isPending ? "Triggering…" : "Run Global Backup Now"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent backups</CardTitle>
        </CardHeader>
        <CardContent className="divide-y px-0">
          {records.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">No backups yet.</p>
          )}
          {records.slice(0, 30).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
              <p className="w-16 text-sm font-medium capitalize">{r.scope}</p>
              <p className="w-20 text-sm capitalize">{r.status}</p>
              <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {r.note ?? recordLabel(r.organization_id)}
              </p>
              <p className="text-xs text-muted-foreground">
                {r.started_at ? formatDateTime(r.started_at) : "—"}
              </p>
              <p className="w-24 text-right text-xs text-muted-foreground">
                {formatBytes(Number(r.size_bytes ?? 0))}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}