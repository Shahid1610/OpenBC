"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PlatformSettingsRow, PlanRow } from "../actions";
import { updatePlatformSettings, savePlan, setDefaultPlan } from "../actions";
import { formatINR } from "@/lib/admin-utils";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "general", label: "General" },
  { key: "email", label: "Email" },
  { key: "backup", label: "Backup" },
  { key: "pricing", label: "Pricing" },
] as const;

export function SettingsPanel({
  settings,
  plans,
}: {
  settings: PlatformSettingsRow | null;
  plans: PlanRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("general");
  const [commit, setCommit] = useState<"saved" | "saving" | "error" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [general, setGeneral] = useState({
    platform_name: settings?.platform_name ?? "OpenBC",
    registration_mode: settings?.registration_mode ?? "invite_only",
    default_trial_days: settings?.default_trial_days ?? 7,
    default_grace_days: settings?.default_grace_days ?? 5,
  });
  const [email, setEmail] = useState({
    email_sender_name: settings?.email_sender_name ?? "OpenBC",
    email_sender_address: settings?.email_sender_address ?? "",
  });
  const [backup, setBackup] = useState({
    backup_schedule: settings?.backup_schedule ?? "daily",
    backup_retention_days: settings?.backup_retention_days ?? 30,
  });
  const [newPlan, setNewPlan] = useState({
    name: "",
    monthly_amount: 0,
    yearly_amount: 0,
  });

  const [isPending, startTransition] = useTransition();

  function runSave(
    payload: Parameters<typeof updatePlatformSettings>[0]
  ) {
    setCommit("saving");
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updatePlatformSettings(payload);
      if (!res.success) {
        setCommit("error");
        setErrorMsg(res.error);
        return;
      }
      setCommit("saved");
      router.refresh();
    });
  }

  function createPlan() {
    setCommit("saving");
    setErrorMsg(null);
    startTransition(async () => {
      const res = await savePlan({
        name: newPlan.name,
        monthly_amount: newPlan.monthly_amount,
        yearly_amount: newPlan.yearly_amount,
        features: {},
        is_active: true,
      });
      if (!res.success) {
        setCommit("error");
        setErrorMsg(res.error);
        return;
      }
      setNewPlan({ name: "", monthly_amount: 0, yearly_amount: 0 });
      setCommit("saved");
      router.refresh();
    });
  }

  function updatePlanActive(id: string, is_active: boolean) {
    setCommit("saving");
    startTransition(async () => {
      const res = await savePlan({
        id,
        name: plans.find((p) => p.id === id)?.name ?? "",
        monthly_amount: Number(plans.find((p) => p.id === id)?.monthly_amount ?? 0),
        yearly_amount: Number(plans.find((p) => p.id === id)?.yearly_amount ?? 0),
        features: (plans.find((p) => p.id === id) ?? { features: {} }).features,
        is_active,
      });
      if (!res.success) {
        setCommit("error");
        setErrorMsg(res.error);
        router.refresh();
        return;
      }
      setCommit("saved");
      router.refresh();
    });
  }

  function setDefault(id: string | null) {
    startTransition(async () => {
      const res = await setDefaultPlan(id);
      if (!res.success) {
        setCommit("error");
        setErrorMsg(res.error);
        return;
      }
      router.refresh();
    });
  }

  const commitHint =
    commit === "saved" ? (
      <span className="text-sm text-emerald-600">Saved.</span>
    ) : commit === "error" ? (
      <span className="text-sm text-red-600">{errorMsg}</span>
    ) : commit === "saving" ? (
      <span className="text-sm text-muted-foreground">Saving…</span>
    ) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === t.key
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {commitHint}
      </div>

      {tab === "general" && (
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>Platform identity and new-company defaults.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Platform name">
              <Input
                value={general.platform_name}
                onChange={(e) => setGeneral({ ...general, platform_name: e.target.value })}
              />
            </Field>
            <div>
              <p className="mb-2 text-sm font-medium">Registration mode</p>
              <div className="flex gap-3">
                {(
                  [
                    ["open", "Open — anyone can sign up"],
                    ["invite_only", "Invite only — admin grants access"],
                    ["closed", "Closed — no public signups"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGeneral({ ...general, registration_mode: value })}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-left text-sm",
                      general.registration_mode === value
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                        : "hover:border-foreground/30"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Default trial days">
                <Input
                  type="number"
                  value={general.default_trial_days}
                  onChange={(e) => setGeneral({ ...general, default_trial_days: Number(e.target.value) })}
                />
              </Field>
              <Field label="Default grace days">
                <Input
                  type="number"
                  value={general.default_grace_days}
                  onChange={(e) => setGeneral({ ...general, default_grace_days: Number(e.target.value) })}
                />
              </Field>
            </div>
            <Button
              onClick={() =>
                runSave({
                  platform_name: general.platform_name,
                  registration_mode: general.registration_mode,
                  default_trial_days: general.default_trial_days,
                  default_grace_days: general.default_grace_days,
                })
              }
              disabled={isPending}
            >
              Save general settings
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === "email" && (
        <Card>
          <CardHeader>
            <CardTitle>Email</CardTitle>
            <CardDescription>Sender identity for transactional emails.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Sender name">
              <Input
                value={email.email_sender_name}
                onChange={(e) => setEmail({ ...email, email_sender_name: e.target.value })}
              />
            </Field>
            <Field label="Sender address">
              <Input
                type="email"
                value={email.email_sender_address}
                onChange={(e) => setEmail({ ...email, email_sender_address: e.target.value })}
                placeholder="noreply@openbc.app"
              />
            </Field>
            <Button
              onClick={() =>
                runSave({
                  email_sender_name: email.email_sender_name,
                  email_sender_address: email.email_sender_address || null,
                })
              }
              disabled={isPending}
            >
              Save email settings
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === "backup" && (
        <Card>
          <CardHeader>
            <CardTitle>Backup</CardTitle>
            <CardDescription>Backup cadence and retention. See the Backup page for records.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Schedule">
              <select
                value={backup.backup_schedule}
                onChange={(e) => setBackup({ ...backup, backup_schedule: e.target.value })}
                className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm"
              >
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="manual">Manual only</option>
              </select>
            </Field>
            <Field label="Retention (days)">
              <Input
                type="number"
                value={backup.backup_retention_days}
                onChange={(e) => setBackup({ ...backup, backup_retention_days: Number(e.target.value) })}
              />
            </Field>
            <Button
              onClick={() =>
                runSave({
                  backup_schedule: backup.backup_schedule,
                  backup_retention_days: backup.backup_retention_days,
                })
              }
              disabled={isPending}
            >
              Save backup settings
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === "pricing" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Plans</CardTitle>
              <CardDescription>Pricing plans available when onboarding companies.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {plans.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {p.name}
                      {p.is_default && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatINR(p.monthly_amount)}/mo · {formatINR(p.yearly_amount)}/yr ·{" "}
                      {p.is_active ? "Active" : "Archived"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!p.is_default && (
                      <Button size="sm" variant="outline" onClick={() => setDefault(p.id)}>
                        Set default
                      </Button>
                    )}
                    {p.is_default && (
                      <Button size="sm" variant="ghost" onClick={() => setDefault(null)}>
                        Clear default
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={p.is_active ? "secondary" : "default"}
                      onClick={() => updatePlanActive(p.id, !p.is_active)}
                      disabled={isPending}
                    >
                      {p.is_active ? "Archive" : "Restore"}
                    </Button>
                  </div>
                </div>
              ))}
              {plans.length === 0 && (
                <p className="text-sm text-muted-foreground">No plans yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add a plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Plan name">
                  <Input
                    value={newPlan.name}
                    onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                    placeholder="e.g. Business"
                  />
                </Field>
                <Field label="Monthly (₹)">
                  <Input
                    type="number"
                    value={newPlan.monthly_amount}
                    onChange={(e) => setNewPlan({ ...newPlan, monthly_amount: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Yearly (₹)">
                  <Input
                    type="number"
                    value={newPlan.yearly_amount}
                    onChange={(e) => setNewPlan({ ...newPlan, yearly_amount: Number(e.target.value) })}
                  />
                </Field>
              </div>
              <Button onClick={createPlan} disabled={isPending || !newPlan.name.trim()}>
                Add plan
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}