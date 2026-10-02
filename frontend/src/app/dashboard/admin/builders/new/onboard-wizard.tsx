"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PlanRow, ModuleRow } from "../../actions";
import { provisionOrganization, type ProvisionInput } from "../../actions";
import { formatINR } from "@/lib/admin-utils";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = ["Company", "Owner Login", "Subscription Plan", "ERP Modules", "Review"];

const CATEGORY_LABELS: Record<string, string> = {
  erp: "ERP Modules",
  project: "Project Modules",
};

const PLAN_HINTS: Record<string, string> = {
  "pro": "Billed monthly in arrears, includes core ERP modules.",
};

export function OnboardWizard({
  plans,
  modules,
}: {
  plans: PlanRow[];
  modules: ModuleRow[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [org, setOrg] = useState({
    name: "",
    contactEmail: "",
    contactPhone: "",
    address: "",
  });
  const [owner, setOwner] = useState({
    fullName: "",
    email: "",
    password: "",
    showPassword: false,
  });
  const [plan, setPlan] = useState({
    id: plans.find((p) => p.is_default)?.id ?? plans[0]?.id ?? "",
    cycle: "monthly" as "monthly" | "yearly",
    trialDays: 0,
    useTrial: false,
  });
  const [selectedModules, setSelectedModules] = useState<string[]>([]);

  const activePlans = plans.filter((p) => p.is_active);
  const selectedPlan = activePlans.find((p) => p.id === plan.id) ?? null;
  const planAmount = selectedPlan
    ? plan.cycle === "yearly"
      ? selectedPlan.yearly_amount
      : selectedPlan.monthly_amount
    : 0;

  const groupedModules = useMemo(() => {
    const map = new Map<string, ModuleRow[]>();
    for (const m of modules) {
      const list = map.get(m.category) ?? [];
      list.push(m);
      map.set(m.category, list);
    }
    return [...map.entries()];
  }, [modules]);

  function toggleModule(key: string, requiresModules: string[] | null) {
    setSelectedModules((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      const needs = (requiresModules ?? []).filter((r) => !prev.includes(r));
      return [...prev, key, ...needs];
    });
  }

  const stepValid: boolean[] = [
    org.name.trim().length > 0,
    owner.fullName.trim().length > 0 &&
      /.+@.+\..+/.test(owner.email.trim()) &&
      owner.password.length >= 6,
    !!selectedPlan,
    selectedModules.length > 0,
    true,
  ];

  const nameLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of modules) map.set(m.key, m.name);
    return map;
  }, [modules]);

  function goTo(next: number) {
    setError(null);
    if (next < step) {
      setStep(next);
      return;
    }
    for (let i = step; i < Math.min(next, STEPS.length); i++) {
      if (!stepValid[i]) {
        setError(stepError(i));
        return;
      }
    }
    setStep(next);
  }

  function stepError(i: number): string {
    switch (i) {
      case 0:
        return "Enter the company name to continue.";
      case 1:
        return "Enter the owner's full name, a valid email, and a password of at least 6 characters.";
      case 2:
        return "Select a subscription plan.";
      case 3:
        return "Select at least one ERP module.";
      default:
        return "";
    }
  }

  function submit() {
    setError(null);
    const input: ProvisionInput = {
      org_name: org.name,
      contact_email: org.contactEmail,
      contact_phone: org.contactPhone,
      registered_address: org.address,
      owner_full_name: owner.fullName,
      owner_email: owner.email,
      owner_password: owner.password,
      plan_id: plan.id,
      billing_cycle: plan.cycle,
      module_keys: selectedModules,
      trial_days: plan.useTrial ? plan.trialDays : 0,
    };
    startTransition(async () => {
      const res = await provisionOrganization(input);
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.push(`/dashboard/admin/builders/${res.data}`);
    });
  }

  return (
    <Card>
      <CardContent className="space-y-6 pt-0">
        {/* Stepper */}
        <ol className="flex items-center gap-2">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  i === step
                    ? "bg-blue-600 text-white"
                    : i < step
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground"
                )}
              >
                {i < step ? "✓" : i + 1}
              </span>
              <span
                className={cn(
                  "hidden text-xs font-medium sm:block",
                  i === step ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {label}
              </span>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
            </li>
          ))}
        </ol>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40">
            {error}
          </p>
        )}

        {/* Step 1 — Company */}
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold">Company details</h2>
              <p className="text-sm text-muted-foreground">
                Basic contact information for the construction company.
              </p>
            </div>
            <Field label="Company name *">
              <Input
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
                placeholder="e.g. Skyline Constructions"
              />
            </Field>
            <Field label="Billing / contact email">
              <Input
                type="email"
                value={org.contactEmail}
                onChange={(e) => setOrg({ ...org, contactEmail: e.target.value })}
                placeholder="billing@company.com"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={org.contactPhone}
                onChange={(e) => setOrg({ ...org, contactPhone: e.target.value })}
                placeholder="+91 98xxxxxx00"
              />
            </Field>
            <Field label="Registered address">
              <Input
                value={org.address}
                onChange={(e) => setOrg({ ...org, address: e.target.value })}
                placeholder="Office address"
              />
            </Field>
          </div>
        )}

        {/* Step 2 — Owner login */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold">Owner login credentials</h2>
              <p className="text-sm text-muted-foreground">
                This creates the real auth account the owner uses to sign in.
              </p>
            </div>
            <Field label="Owner full name *">
              <Input
                value={owner.fullName}
                onChange={(e) => setOwner({ ...owner, fullName: e.target.value })}
                placeholder="e.g. Ramesh Kumar"
              />
            </Field>
            <Field label="Owner email *">
              <Input
                type="email"
                value={owner.email}
                onChange={(e) => setOwner({ ...owner, email: e.target.value })}
                placeholder="owner@company.com"
              />
            </Field>
            <Field label="Password *">
              <Input
                type={owner.showPassword ? "text" : "password"}
                value={owner.password}
                onChange={(e) => setOwner({ ...owner, password: e.target.value })}
                placeholder="Minimum 6 characters"
              />
              <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={owner.showPassword}
                  onChange={(e) => setOwner({ ...owner, showPassword: e.target.checked })}
                />
                Show password
              </label>
            </Field>
          </div>
        )}

        {/* Step 3 — Subscription plan */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold">Subscription plan</h2>
              <p className="text-sm text-muted-foreground">
                Choose the plan and billing cycle, or start on a free trial.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activePlans.map((p) => {
                const monthly = Number(p.monthly_amount);
                const yearlyMonthly = Math.round((Number(p.yearly_amount) / 12) * 100) / 100;
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => setPlan({ ...plan, id: p.id })}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-colors",
                      plan.id === p.id
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                        : "hover:border-foreground/30"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{p.name}</span>
                      {p.is_default && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-bold">
                      {formatINR(monthly)}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}/ month
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      or {formatINR(yearlyMonthly)}/month billed yearly
                    </p>
                    {PLAN_HINTS[p.name.toLowerCase()] && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {PLAN_HINTS[p.name.toLowerCase()]}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPlan({ ...plan, cycle: "monthly" })}
                className={cn(
                  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium",
                  plan.cycle === "monthly"
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                    : "hover:border-foreground/30"
                )}
              >
                Monthly — {formatINR(Number(selectedPlan?.monthly_amount ?? 0))}
              </button>
              <button
                type="button"
                onClick={() => setPlan({ ...plan, cycle: "yearly" })}
                className={cn(
                  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium",
                  plan.cycle === "yearly"
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                    : "hover:border-foreground/30"
                )}
              >
                Yearly — {formatINR(Number(selectedPlan?.yearly_amount ?? 0))}
              </button>
            </div>

            <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={plan.useTrial}
                onChange={(e) => setPlan({ ...plan, useTrial: e.target.checked })}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">Start on a free trial</span>
                <span className="text-muted-foreground">
                  {" "}
                  — the company is billed only after the trial ends.
                </span>
              </span>
            </label>
            {plan.useTrial && (
              <Field label="Trial duration (days)">
                <Input
                  type="number"
                  value={plan.trialDays}
                  onChange={(e) =>
                    setPlan({ ...plan, trialDays: Number(e.target.value) })
                  }
                />
              </Field>
            )}
          </div>
        )}

        {/* Step 4 — ERP modules */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold">Enable ERP modules</h2>
              <p className="text-sm text-muted-foreground">
                Choose what this company gets on day one. Add-ons and project modules can be toggled later.
              </p>
            </div>
            {groupedModules.map(([category, moduleList]) => (
              <div key={category}>
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                  {CATEGORY_LABELS[category] ?? category}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {moduleList.map((m) => {
                    const selected = selectedModules.includes(m.key);
                    return (
                      <button
                        type="button"
                        key={m.key}
                        onClick={() => toggleModule(m.key, m.requires_modules)}
                        className={cn(
                          "flex items-start justify-between gap-2 rounded-lg border p-3 text-left transition-colors",
                          selected
                            ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                            : "hover:border-foreground/30"
                        )}
                      >
                        <span>
                          <span className="block text-sm font-medium">{m.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {m.scope === "project" ? "Project module" : "ERP module"}
                            {m.is_addon ? " · add-on" : ""}
                          </span>
                        </span>
                        <input type="checkbox" readOnly checked={selected} className="mt-0.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Step 5 — Review */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold">Review &amp; confirm</h2>
              <p className="text-sm text-muted-foreground">
                This will create the auth login, company, subscription, and modules in one go.
              </p>
            </div>
            <dl className="space-y-2 rounded-lg border p-4 text-sm">
              <ReviewRow k="Company" v={org.name} />
              <ReviewRow k="Contact" v={[org.contactEmail, org.contactPhone].filter(Boolean).join(" · ") || "—"} />
              <ReviewRow k="Owner" v={`${owner.fullName} <${owner.email}>`} />
              <ReviewRow
                k="Plan"
                v={
                  selectedPlan
                    ? `${selectedPlan.name} · ${plan.cycle} · ${formatINR(planAmount)}/${plan.cycle === "yearly" ? "yr" : "mo"}`
                    : "—"
                }
              />
              <ReviewRow
                k="Billing"
                v={plan.useTrial ? `Free trial ${plan.trialDays} days, then billed` : "Billed from day one"}
              />
              <ReviewRow k="Modules" v={selectedModules.map((k) => nameLookup.get(k) ?? k).join(", ")} />
            </dl>
          </div>
        )}

        {/* Footer nav */}
        <div className="flex items-center justify-between border-t pt-4">
          <Button type="button" variant="ghost" onClick={() => goTo(step - 1)} disabled={step === 0}>
            Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => goTo(step + 1)}>
              Continue
            </Button>
          ) : (
            <Button type="button" onClick={submit} disabled={isPending}>
              {isPending ? "Creating…" : "Create Organization"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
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

function ReviewRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}