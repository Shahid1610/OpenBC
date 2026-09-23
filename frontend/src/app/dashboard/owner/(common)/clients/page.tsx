import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { ClientsList } from "./clients-list";
import BackToDashboard from "@/components/shared/back-to-dashboard";

interface ProjectLink {
  id: string;
  projectId: string;
  projectName: string;
  accessStatus: "active" | "revoked";
  token: {
    id: string;
    status: "valid" | "expired" | "revoked";
    expiresAt: string | null;
    lastUsedAt: string | null;
  } | null;
}

export interface ClientSummary {
  id: string;
  name: string;
  email: string | null;
  company: string | null;
  phone: string | null;
  status: "active" | "inactive";
  links: ProjectLink[];
}

export interface OrgProject {
  id: string;
  name: string;
}

export default async function OwnerClientsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    notFound();
  }

  const orgId = membership.organization_id;

  let clientSummary: ClientSummary[] = [];
  let orgProjects: OrgProject[] = [];

  try {
    // Org clients.
    const { data: clientRows, error: clientError } = await supabase
      .from("clients")
      .select("id, name, email, company, phone, status")
      .eq("organization_id", orgId)
      .order("name");

    if (clientError) {
      throw new Error(friendlyDbError(clientError, "Failed to load clients."));
    }

    const clients = (clientRows ?? []) as {
      id: string;
      name: string;
      email: string | null;
      company: string | null;
      phone: string | null;
      status: "active" | "inactive";
    }[];

    const clientIds = clients.map((c) => c.id);

    // Linked projects for these clients.
    // NOTE: `projects` is a to-one FK embed, so PostgREST returns a single object
    // (not an array). Access it directly with `.name`, matching the team page pattern.
    const linkRows: {
      id: string;
      client_id: string;
      project_id: string;
      access_status: "active" | "revoked";
      project_name: string;
    }[] = [];

    if (clientIds.length > 0) {
      const { data, error: linksError } = await supabase
        .from("project_clients")
        .select(
          "id, client_id, project_id, access_status, projects!project_clients_project_id_fkey(id, name)"
        )
        .in("client_id", clientIds);

      if (linksError) {
        throw new Error(
          friendlyDbError(linksError, "Failed to load client project links.")
        );
      }

      for (const row of (data ?? []) as unknown as {
        id: string;
        client_id: string;
        project_id: string;
        access_status: "active" | "revoked";
        projects: { id: string; name: string } | null;
      }[]) {
        linkRows.push({
          id: row.id,
          client_id: row.client_id,
          project_id: row.project_id,
          access_status: row.access_status,
          project_name: row.projects?.name ?? "Unknown project",
        });
      }
    }

    const projectClientIds = linkRows.map((l) => l.id);

    // Latest token per project_client (metadata only, no plaintext involved).
    const tokenRows: {
      id: string;
      project_client_id: string;
      status: "valid" | "expired" | "revoked";
      expires_at: string | null;
      last_used_at: string | null;
    }[] = [];

    if (projectClientIds.length > 0) {
      const { data, error: tokensError } = await supabase
        .from("client_access_tokens")
        .select("id, project_client_id, status, expires_at, last_used_at")
        .in("project_client_id", projectClientIds)
        .order("created_at", { ascending: false });

      if (tokensError) {
        throw new Error(
          friendlyDbError(tokensError, "Failed to load access tokens.")
        );
      }

      tokenRows.push(...((data ?? []) as typeof tokenRows));
    }

    const tokenByProjectClient = new Map<string, typeof tokenRows[number]>();
    for (const t of tokenRows) {
      if (!tokenByProjectClient.has(t.project_client_id)) {
        tokenByProjectClient.set(t.project_client_id, t);
      }
    }

    clientSummary = clients.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      company: c.company,
      phone: c.phone,
      status: c.status,
      links: linkRows
        .filter((l) => l.client_id === c.id)
        .map((l) => {
          const token = tokenByProjectClient.get(l.id);
          return {
            id: l.id,
            projectId: l.project_id,
            projectName: l.project_name,
            accessStatus: l.access_status,
            token: token
              ? {
                  id: token.id,
                  status: token.status,
                  expiresAt: token.expires_at,
                  lastUsedAt: token.last_used_at,
                }
              : null,
          };
        }),
    }));

    // Org projects for the "Link to project" dropdown.
    const { data: projectRows, error: projectsError } = await supabase
      .from("projects")
      .select("id, name")
      .eq("organization_id", orgId)
      .order("name");

    if (projectsError) {
      throw new Error(friendlyDbError(projectsError, "Failed to load projects."));
    }

    orgProjects = (projectRows ?? []).map((p) => ({
      id: p.id,
      name: p.name,
    }));
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load clients">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackToDashboard />
      <ClientsList
        initialClients={clientSummary}
        orgProjects={orgProjects}
      />
    </div>
  );
}
