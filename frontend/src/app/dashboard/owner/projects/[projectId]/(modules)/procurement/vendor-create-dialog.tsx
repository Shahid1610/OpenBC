"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IconLoader2 } from "@tabler/icons-react";
import { createVendor } from "./actions";

interface VendorCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}

export function VendorCreateDialog({ open, onOpenChange, projectId }: VendorCreateDialogProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!open) return null;

  function resetForm() {
    setName("");
    setCategory("");
    setContactPerson("");
    setContactPhone("");
    setContactEmail("");
    setGstin("");
    setError(null);
    setSuccess(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Vendor / Supplier name is required.");
      return;
    }

    setLoading(true);
    try {
      await createVendor(projectId, {
        name: name.trim(),
        category: category.trim() || null,
        contactPerson: contactPerson.trim() || null,
        contactPhone: contactPhone.trim() || null,
        contactEmail: contactEmail.trim() || null,
        gstin: gstin.trim() || null,
      });
      setSuccess(true);
      setTimeout(() => {
        resetForm();
        onOpenChange(false);
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create vendor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Add Vendor / Supplier</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { resetForm(); onOpenChange(false); }}
              disabled={loading}
              className="h-8 w-8 p-0"
            >
              ✕
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Vendors are shared across all projects in this organization.
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>
            )}
            {success && (
              <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 p-2.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                Vendor created successfully.
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Vendor / Supplier Name <span className="text-destructive">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ACC Cement, UltraTech, Local Steel Traders"
                className="h-8 text-xs"
                disabled={loading}
                autoFocus
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Category</label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Cement, Steel, Electrical, Plumbing, Hardware"
                className="h-8 text-xs"
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Contact Person</label>
                <Input
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Primary contact name"
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Phone</label>
                <Input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Email</label>
                <Input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="vendor@example.com"
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">GSTIN</label>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="22AAAAA0000A1Z5"
                  className="h-8 text-xs uppercase"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }} disabled={loading} className="h-8 text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={loading || success} className="h-8 text-xs gap-1.5">
                {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loading ? "Saving..." : success ? "Saved" : "Add Vendor"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
