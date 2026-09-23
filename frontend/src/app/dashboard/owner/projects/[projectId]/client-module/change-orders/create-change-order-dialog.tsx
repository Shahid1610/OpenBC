"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/error-banner";
import { createChangeOrder, getProjectClients } from "./actions";

interface ChangeOrderItem {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: string;
  cost_impact: number | null;
  schedule_impact_days: number | null;
  created_by: string | null;
  creator_name: string | null;
  client_id: string | null;
  client_name: string | null;
  client_response: string | null;
  responded_at: string | null;
  response_notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ClientOption {
  id: string;
  name: string;
}

interface CreateChangeOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onOrderCreated: (order: ChangeOrderItem) => void;
}

export function CreateChangeOrderDialog({
  open,
  onOpenChange,
  projectId,
  onOrderCreated,
}: CreateChangeOrderDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [costImpact, setCostImpact] = useState("");
  const [scheduleImpactDays, setScheduleImpactDays] = useState("");
  const [clientId, setClientId] = useState("");
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingClients, setLoadingClients] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoadingClients(true);
    getProjectClients(projectId).then((result) => {
      if (result.success && result.clients) {
        setClients(result.clients);
      }
      setLoadingClients(false);
    });
  }, [open, projectId]);

  function resetForm() {
    setTitle("");
    setDescription("");
    setCostImpact("");
    setScheduleImpactDays("");
    setClientId("");
    setError(null);
  }

  function handleClose() {
    resetForm();
    onOpenChange(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await createChangeOrder(projectId, {
      title,
      description: description || undefined,
      cost_impact: costImpact ? Number(costImpact) : undefined,
      schedule_impact_days: scheduleImpactDays ? Number(scheduleImpactDays) : undefined,
      client_id: clientId || undefined,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create change order");
      return;
    }

    const selectedClient = clients.find((c) => c.id === clientId) ?? null;

    onOrderCreated({
      id: result.change_order_id!,
      project_id: projectId,
      title: title.trim(),
      description: description || null,
      status: "draft",
      cost_impact: costImpact ? Number(costImpact) : null,
      schedule_impact_days: scheduleImpactDays ? Number(scheduleImpactDays) : null,
      created_by: null,
      creator_name: null,
      client_id: clientId || null,
      client_name: selectedClient?.name ?? null,
      client_response: null,
      responded_at: null,
      response_notes: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    resetForm();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">New Change Order</h2>
          <button
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. HVAC system upgrade"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the change order and reason"
              rows={3}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Client
            </label>
            {loadingClients ? (
              <p className="text-sm text-muted-foreground">Loading clients...</p>
            ) : clients.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No clients assigned to this project yet.
              </p>
            ) : (
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Select a client (optional)</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Cost Impact ($)
              </label>
              <Input
                type="number"
                value={costImpact}
                onChange={(e) => setCostImpact(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Schedule Impact (days)
              </label>
              <Input
                type="number"
                value={scheduleImpactDays}
                onChange={(e) => setScheduleImpactDays(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !title.trim()}>
              {loading ? "Creating..." : "Create Change Order"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
