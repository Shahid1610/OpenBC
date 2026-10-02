"use client";

import { useMemo, useState } from "react";
import { formatDateTime } from "@/lib/admin-utils";
import type { AuditEntryRow } from "../actions";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const ACTOR_LABELS: Record<string, string> = {
  user: "User",
  client: "Client",
  system: "System",
};

export function AuditLogTable({
  entries,
  orgNames,
}: {
  entries: (AuditEntryRow & { orgName: string | null })[];
  orgNames: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const orgOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const e of entries) {
      if (e.organization_id && e.orgName) seen.add(e.organization_id);
    }
    return [...seen].map((id) => ({ id, name: orgNames[id] }));
  }, [entries, orgNames]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (orgFilter !== "all" && e.organization_id !== orgFilter) return false;
      if (!q) return true;
      return (
        e.action.toLowerCase().includes(q) ||
        (e.entity_type ?? "").toLowerCase().includes(q) ||
        (e.orgName ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, query, orgFilter]);

  const actorName = (e: AuditEntryRow) => {
    const type = ACTOR_LABELS[e.actor_type ?? ""] ?? e.actor_type ?? "—";
    if (e.actor_user_id) return `${type} (${e.actor_user_id.slice(0, 8)})`;
    return type;
  };

  const diff = (e: AuditEntryRow) => {
    const before = e.before_data ?? {};
    const after = e.after_data ?? {};
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const out: { f: string; b: string; a: string }[] = [];
    for (const key of keys) {
      const b = JSON.stringify(before[key]);
      const a = JSON.stringify(after[key]);
      if (b !== a) {
        out.push({
          f: key.replace(/_/g, " "),
          b: before[key] === undefined ? "—" : formatValue(before[key]),
          a: after[key] === undefined ? "—" : formatValue(after[key]),
        });
      }
    }
    return out;
  };

  return (
    <div className="space-y-4">
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Input
            type="search"
            placeholder="Search action, entity, org…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="max-w-xs"
          />
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm"
          >
            <option value="all">All organizations</option>
            {orgOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <span className="ml-auto text-sm text-muted-foreground">
            {filtered.length} of {entries.length} entries
          </span>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y px-0">
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No audit entries match.
            </p>
          )}
          {filtered.slice(0, 100).map((e) => (
            <div key={e.id} className="px-4 py-3">
              <button
                type="button"
                onClick={() => setExpandedId(expandedId === e.id ? null : e.id)}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left"
              >
                <span className="w-16 shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(e.created_at)}
                </span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                  {e.action.replace(/_/g, " ")}
                </span>
                <span className="truncate text-sm">
                  {e.entity_type ? e.entity_type.replace(/_/g, " ") : "system"}
                  {e.orgName ? ` · ${e.orgName}` : ""}
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {actorName(e)}
                </span>
              </button>
              {expandedId === e.id && diff(e).length > 0 && (
                <div className="mt-2 overflow-hidden rounded-lg border">
                  {diff(e).map((d, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-1 gap-1 border-b px-3 py-2 text-sm last:border-0 sm:grid-cols-3"
                    >
                      <p className="font-medium capitalize">{d.f}</p>
                      <p className="text-muted-foreground">
                        {d.b === d.a && d.b === "null" ? "unchanged" : d.b}
                      </p>
                      <p className="font-medium text-emerald-700 dark:text-emerald-300">{d.a}</p>
                    </div>
                  ))}
                </div>
              )}
              {expandedId === e.id && diff(e).length === 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  No field diffs recorded for this entry.
                </p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}