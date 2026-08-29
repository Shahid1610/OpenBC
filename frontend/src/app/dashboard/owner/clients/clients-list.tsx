"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CLIENT_STATUS_LABELS,
  CLIENT_STATUS_COLORS,
  ACCESS_STATUS_LABELS,
  ACCESS_STATUS_COLORS,
  TOKEN_STATUS_LABELS,
  TOKEN_STATUS_COLORS,
  formatDate,
} from "./constants";
import {
  addClient,
  linkClientToProject,
  generateMagicLink,
  revokeMagicLink,
} from "./actions";
import type { ClientSummary, OrgProject } from "./page";

interface ClientsListProps {
  initialClients: ClientSummary[];
  orgProjects: OrgProject[];
}

interface GeneratedLink {
  projectClientId: string;
  url: string;
}

export function ClientsList({ initialClients, orgProjects }: ClientsListProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  // Add client dialog
  const [addOpen, setAddOpen] = useState(false);

  // Link to project dialog
  const [linkTarget, setLinkTarget] = useState<ClientSummary | null>(null);

  // One-time generated magic link
  const [generated, setGenerated] = useState<GeneratedLink | null>(null);

  function refresh() {
    router.refresh();
  }

  function handleClientAdded() {
    setAddOpen(false);
    refresh();
  }

  function handleLinked() {
    setLinkTarget(null);
    refresh();
  }

  async function handleGenerate(projectClientId: string) {
    setError(null);
    const result = await generateMagicLink(projectClientId, 30);
    if (!result.success || !result.plaintextToken) {
      setError(result.error ?? "Unable to generate magic link");
      return;
    }
    const url = `${window.location.origin}/portal/${result.plaintextToken}`;
    setGenerated({ projectClientId, url });
    refresh();
  }

  async function handleRevoke(tokenId: string) {
    setError(null);
    const result = await revokeMagicLink(tokenId);
    if (!result.success) {
      setError(result.error ?? "Unable to revoke magic link");
      return;
    }
    refresh();
  }

  function dismissGenerated() {
    // Drop the plaintext from state immediately; it cannot be shown again.
    setGenerated(null);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Clients</h2>
          <p className="text-sm text-muted-foreground">
            Manage client companies and their project access.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          Add Client
        </Button>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {/* One-time generated link */}
      {generated && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <svg className="h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Copy this now — it cannot be shown again.</span>
            </div>
            <button
              onClick={dismissGenerated}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 break-all rounded-md border bg-background px-3 py-2 text-sm font-mono">
              {generated.url}
            </code>
            <CopyButton text={generated.url} />
          </div>
        </div>
      )}

      {/* Client list */}
      {initialClients.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <p className="text-lg font-medium text-muted-foreground">No clients yet</p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Add a client company and link them to a project to get started.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            Add Client
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {initialClients.map((client) => (
            <div key={client.id} className="rounded-lg border p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{client.name}</span>
                    <Badge
                      variant="secondary"
                      className={`text-xs ${CLIENT_STATUS_COLORS[client.status] ?? ""}`}
                    >
                      {CLIENT_STATUS_LABELS[client.status] ?? client.status}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {client.email && <span className="truncate">{client.email}</span>}
                    {client.company && <span className="truncate">{client.company}</span>}
                    {client.phone && <span className="truncate">{client.phone}</span>}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={() => setLinkTarget(client)}
                  disabled={orgProjects.length === 0}
                >
                  Link to project
                </Button>
              </div>

              {/* Linked projects + tokens */}
              <div className="mt-3 space-y-2">
                {client.links.length === 0 ? (
                  <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                    Not linked to any projects.
                  </p>
                ) : (
                  client.links.map((link) => {
                    const token = link.token;
                    const isActiveLink = link.accessStatus === "active";
                    return (
                      <div
                        key={link.id}
                        className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">
                              {link.projectName}
                            </span>
                            <Badge
                              variant="secondary"
                              className={`text-xs ${ACCESS_STATUS_COLORS[link.accessStatus] ?? ""}`}
                            >
                              {ACCESS_STATUS_LABELS[link.accessStatus] ?? link.accessStatus}
                            </Badge>
                          </div>
                          {token ? (
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <Badge
                                variant="secondary"
                                className={`text-xs ${TOKEN_STATUS_COLORS[token.status] ?? ""}`}
                              >
                                {TOKEN_STATUS_LABELS[token.status] ?? token.status}
                              </Badge>
                              <span>Expires {formatDate(token.expiresAt)}</span>
                              {token.lastUsedAt && (
                                <span>Last used {formatDate(token.lastUsedAt)}</span>
                              )}
                            </div>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground">
                              No access token generated yet.
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {isActiveLink && (
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleGenerate(link.id)}
                            >
                              Generate Magic Link
                            </Button>
                          )}
                          {token && token.status === "valid" && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleRevoke(token.id)}
                            >
                              Revoke
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <AddClientDialog onClose={() => setAddOpen(false)} onAdded={handleClientAdded} />
      )}

      {linkTarget && (
        <LinkClientDialog
          client={linkTarget}
          orgProjects={orgProjects}
          onClose={() => setLinkTarget(null)}
          onLinked={handleLinked}
        />
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable; ignore
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleCopy} className="shrink-0">
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

// ---- Add Client dialog ----
function AddClientDialog({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await addClient({ name, email, company, phone });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Unable to add client");
      return;
    }

    onAdded();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Add Client</h2>
          <button
            onClick={onClose}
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
              Client name <span className="text-red-500">*</span>
            </label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Company</label>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? "Adding..." : "Add Client"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---- Link to project dialog ----
function LinkClientDialog({
  client,
  orgProjects,
  onClose,
  onLinked,
}: {
  client: ClientSummary;
  orgProjects: OrgProject[];
  onClose: () => void;
  onLinked: () => void;
}) {
  const [projectId, setProjectId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alreadyLinked = new Set(client.links.map((l) => l.projectId));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await linkClientToProject(client.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Unable to link client to project");
      return;
    }

    onLinked();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Link to Project</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="mb-4 text-sm text-muted-foreground">
          Link <span className="font-medium text-foreground">{client.name}</span> to a
          project. The client will be granted access to that project.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {orgProjects.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                No projects available.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium mb-1">
                Project <span className="text-red-500">*</span>
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              >
                <option value="">Select a project...</option>
                {orgProjects
                  .filter((p) => !alreadyLinked.has(p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !projectId || orgProjects.length === 0}
            >
              {loading ? "Linking..." : "Link Client"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
