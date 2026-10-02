"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SuperAdminRow } from "../actions";
import { setSuperAdmin, searchProfileByEmail } from "../actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "../_components/status-badge";

export function SecurityPanel({
  admins,
  currentAdminId,
}: {
  admins: SuperAdminRow[];
  currentAdminId?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState<SuperAdminRow | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function search() {
    setError(null);
    setMatch(null);
    setSearching(true);
    startTransition(async () => {
      const found = await searchProfileByEmail(query);
      setSearching(false);
      if (!found) setError("No user found with that email.");
      setMatch(found);
    });
  }

  function runSet(id: string, isAdmin: boolean) {
    setBusyId(id);
    setError(null);
    startTransition(async () => {
      const res = await setSuperAdmin(id, isAdmin);
      setBusyId(null);
      if (!res.success) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Current Super Admins</CardTitle>
          <CardDescription>
            You cannot remove your own access, and the last admin cannot be removed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {admins.map((a) => {
            const self = currentAdminId === a.id;
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {a.full_name || "—"}
                    {self && (
                      <span className="ml-2 rounded-full bg-blue-600/10 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                        You
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {a.email}
                    {a.phone ? ` · ${a.phone}` : ""}
                  </p>
                </div>
                {!self && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isPending || busyId === a.id || admins.length <= 1}
                    onClick={() => runSet(a.id, false)}
                  >
                    {busyId === a.id ? "Removing…" : "Remove"}
                  </Button>
                )}
              </div>
            );
          })}
          {admins.length === 0 && (
            <p className="text-sm text-muted-foreground">No super admins found.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Grant Super Admin</CardTitle>
          <CardDescription>
            Find an existing profile by email and promote it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="user@company.com"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") search();
              }}
            />
            <Button onClick={search} disabled={isPending || !query.trim()}>
              {searching ? "Searching…" : "Search"}
            </Button>
          </div>
          {match && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {match.full_name || "—"}
                  {match.is_super_admin && <StatusBadge status="trial" label="Admin" className="ml-2" />}
                </p>
                <p className="text-xs text-muted-foreground">{match.email}</p>
              </div>
              {!match.is_super_admin && (
                <Button
                  size="sm"
                  disabled={isPending || busyId === match.id}
                  onClick={() => runSet(match.id, true)}
                >
                  {busyId === match.id ? "Promoting…" : "Make Super Admin"}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}