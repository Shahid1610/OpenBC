"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ModuleRow, OrgRow } from "../actions";
import { toggleOrgModule, fetchEnabledModuleKeys } from "../actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ErpModulesPage({
  modules,
  counts,
  orgs,
}: {
  modules: ModuleRow[];
  counts: Map<string, number>;
  orgs: OrgRow[];
}) {
  const router = useRouter();
  const [selectedOrg, setSelectedOrg] = useState<string>("");
  const [orgModules, setOrgModules] = useState<string[] | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const grouped = useMemo(() => {
    const map = new Map<string, ModuleRow[]>();
    for (const m of modules) {
      const list = map.get(m.category) ?? [];
      list.push(m);
      map.set(m.category, list);
    }
    return [...map.entries()];
  }, [modules]);

  function loadOrg(orgId: string) {
    setSelectedOrg(orgId);
    setError(null);
    if (!orgId) {
      setOrgModules(null);
      return;
    }
    startTransition(async () => {
      const map = await fetchEnabledModuleKeys([orgId]);
      setOrgModules(map.get(orgId) ?? []);
    });
  }

  function runToggle(key: string, enabled: boolean) {
    setBusyKey(key);
    setError(null);
    startTransition(async () => {
      const res = await toggleOrgModule(selectedOrg, key, enabled);
      setBusyKey(null);
      if (!res.success) return setError(res.error);
      const map = await fetchEnabledModuleKeys([selectedOrg]);
      setOrgModules(map.get(selectedOrg) ?? []);
      router.refresh();
    });
  }

  const selectedModules = orgModules ?? [];

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium">Company:</label>
          <select
            value={selectedOrg}
            onChange={(e) => loadOrg(e.target.value)}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            <option value="">— choose a company to toggle modules —</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          {selectedOrg && (
            <span className="text-sm text-muted-foreground">
              {selectedModules.length} enabled
            </span>
          )}
        </CardContent>
      </Card>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
          {error}
        </p>
      )}

      {!selectedOrg && (
        <Card>
          <CardHeader>
            <CardTitle>Module Catalog</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {grouped.map(([category, list]) => (
              <div key={category} className="rounded-lg border p-3">
                <p className="text-sm font-semibold capitalize">{category}</p>
                <ul className="mt-2 space-y-1">
                  {list.map((m) => (
                    <li key={m.key} className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        {m.name}
                        {m.is_addon ? " · add-on" : ""}
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {counts.get(m.key) ?? 0} orgs
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {selectedOrg && (
        <Card>
          <CardHeader>
            <CardTitle>Toggles for {orgs.find((o) => o.id === selectedOrg)?.name}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => {
              const enabled = selectedModules.includes(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  disabled={busyKey === m.key || isPending}
                  onClick={() => runToggle(m.key, !enabled)}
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
                      enabled
                        ? "rounded-full bg-emerald-600/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                        : "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                    }
                  >
                    {enabled ? "Enabled" : "Disabled"}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}