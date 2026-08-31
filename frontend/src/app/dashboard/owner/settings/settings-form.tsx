"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { updateOrganization } from "./actions";

export interface OrganizationFormValues {
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  primaryColor: string | null;
  status: string;
}

export interface OrganizationFeatures {
  site_updates: boolean;
  documents: boolean;
  client_decisions: boolean;
  change_orders: boolean;
  payments: boolean;
}

interface SettingsFormProps {
  organization: OrganizationFormValues;
  features: OrganizationFeatures | null;
}

const FEATURE_LABELS: { key: keyof OrganizationFeatures; label: string }[] = [
  { key: "site_updates", label: "Site updates" },
  { key: "documents", label: "Documents" },
  { key: "client_decisions", label: "Client decisions" },
  { key: "change_orders", label: "Change orders" },
  { key: "payments", label: "Payments" },
];

export function SettingsForm({ organization, features }: SettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(organization.name);
  const [contactEmail, setContactEmail] = useState(organization.contactEmail ?? "");
  const [contactPhone, setContactPhone] = useState(organization.contactPhone ?? "");
  const [primaryColor, setPrimaryColor] = useState(organization.primaryColor ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    const result = await updateOrganization({
      name,
      contactEmail,
      contactPhone,
      primaryColor,
    });

    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Unable to save organization settings");
      return;
    }

    setSaved(true);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold">Basic Information</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Organization-wide details shown to clients and team members.
          </p>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Organization name <span className="text-red-500">*</span>
              </label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Contact email</label>
              <Input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="admin@company.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Contact phone</label>
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 555-000-0000"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Brand color</label>
              <div className="flex items-center gap-2">
                <Input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#000000"}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-8 w-14 px-1"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#2563eb"
                  className="max-w-[180px] font-mono"
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Accent color used in branded views. Leave blank to clear.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Organization Status</h2>
              <p className="text-sm text-muted-foreground">
                Managed by Super Admin. Owners cannot change this.
              </p>
            </div>
            <Badge variant="secondary">
              {organization.status === "active" ? "Active" : "Suspended"}
            </Badge>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold">Feature Configuration</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Managed by Super Admin. Showing current state only.
          </p>
          <div className="flex flex-wrap gap-2">
            {FEATURE_LABELS.map(({ key, label }) => {
              const enabled = features?.[key] ?? false;
              return (
                <Badge
                  key={key}
                  variant={enabled ? "default" : "outline"}
                  className="px-3 py-1 text-sm"
                >
                  {label}: {enabled ? "On" : "Off"}
                </Badge>
              );
            })}
            {!features && (
              <p className="text-sm text-muted-foreground">No feature configuration found.</p>
            )}
          </div>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        {saved && (
          <p className="text-sm text-emerald-600 dark:text-emerald-400">
            Organization settings saved.
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}