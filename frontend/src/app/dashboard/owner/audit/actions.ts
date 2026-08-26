"use server";

import { createClient } from "@/lib/supabase/server";

export interface AuditLogEntry {
  id: string;
  created_at: string;
  action: string;
  entity_type: string;
  metadata: Record<string, unknown>;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  actor_name: string;
  project_name: string | null;
  project_id: string | null;
}

export interface AuditLogResult {
  entries: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

const PAGE_SIZE = 25;

export async function getAuditLogs(
  page: number = 1,
  projectIdFilter: string | null = null
): Promise<AuditLogResult> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { entries: [], total: 0, page: 1, pageSize: PAGE_SIZE };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single();

  if (!membership) {
    return { entries: [], total: 0, page: 1, pageSize: PAGE_SIZE };
  }

  // Build base query
  let query = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .eq("organization_id", membership.organization_id)
    .order("created_at", { ascending: false });

  if (projectIdFilter) {
    query = query.eq("project_id", projectIdFilter);
  }

  // Get total count
  const { count: total } = await query;

  // Paginate
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: logs } = await query.range(from, to);

  if (!logs || logs.length === 0) {
    return { entries: [], total: total ?? 0, page, pageSize: PAGE_SIZE };
  }

  // Resolve actor names
  const actorIds = [...new Set(logs.map((l) => l.actor_user_id).filter(Boolean))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", actorIds);

  const profileMap = new Map(profiles?.map((p) => [p.id, p.full_name]) ?? []);

  // Resolve project names
  const projectIds = [...new Set(logs.map((l) => l.project_id).filter(Boolean))];
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .in("id", projectIds);

  const projectMap = new Map(projects?.map((p) => [p.id, p.name]) ?? []);

  // Map to AuditLogEntry
  const entries: AuditLogEntry[] = logs.map((log) => ({
    id: log.id,
    created_at: log.created_at,
    action: log.action,
    entity_type: log.entity_type,
    metadata: (log.metadata as Record<string, unknown>) ?? {},
    before_data: (log.before_data as Record<string, unknown>) ?? null,
    after_data: (log.after_data as Record<string, unknown>) ?? null,
    actor_name: profileMap.get(log.actor_user_id) ?? "Unknown",
    project_name: log.project_id ? projectMap.get(log.project_id) ?? "Unknown" : null,
    project_id: log.project_id,
  }));

  return {
    entries,
    total: total ?? 0,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getOrgProjects() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single();

  if (!membership) return [];

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", membership.organization_id)
    .order("name");

  return projects ?? [];
}
