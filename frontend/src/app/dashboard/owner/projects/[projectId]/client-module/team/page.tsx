import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { TeamList } from "./team-list";

interface ProjectMemberRow {
  id: string;
  project_id: string;
  user_id: string;
  assigned_at: string;
  assigned_by: string | null;
  status: string;
  profiles:
    | { full_name: string; email: string; avatar_url: string | null }
    | null;
}

interface OrgMemberRow {
  user_id: string;
  role: string;
  status: string;
}

interface OrgMemberProfileRow {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
}

export interface TeamMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: "owner" | "site_engineer";
  status: "active" | "inactive";
  assignedAt: string;
}

export interface EligibleEngineer {
  userId: string;
  fullName: string;
  email: string;
}

export default async function TeamPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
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

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (!project) {
    notFound();
  }

  let team: TeamMember[] = [];
  let eligible: EligibleEngineer[] = [];

  try {
    const { data: memberRows, error } = await supabase
      .from("project_members")
      .select(
        "id, project_id, user_id, assigned_at, assigned_by, status, profiles!project_members_user_id_fkey(full_name, email, avatar_url)"
      )
      .eq("project_id", projectId)
      .order("assigned_at", { ascending: true });

    if (error) {
      throw new Error(
        friendlyDbError(error, "Couldn't load team members. Please try again.")
      );
    }

    const memberList = (memberRows ?? []) as unknown as ProjectMemberRow[];

    const memberUserIds = memberList.map((m) => m.user_id);

    // Resolve organization role for each member.
    let roleMap = new Map<string, string>();
    if (memberUserIds.length > 0) {
      const { data: orgMembers } = await supabase
        .from("organization_members")
        .select("user_id, role")
        .eq("organization_id", membership.organization_id)
        .in("user_id", memberUserIds);
      roleMap = new Map(
        ((orgMembers ?? []) as unknown as OrgMemberRow[]).map((om) => [
          om.user_id,
          om.role,
        ])
      );
    }

    team = memberList.map((member) => ({
      id: member.id,
      userId: member.user_id,
      fullName: member.profiles?.full_name ?? "Unknown",
      email: member.profiles?.email ?? "",
      avatarUrl: member.profiles?.avatar_url ?? null,
      role:
        (roleMap.get(member.user_id) as TeamMember["role"]) || "site_engineer",
      status: (member.status as TeamMember["status"]) || "active",
      assignedAt: member.assigned_at,
    }));

    // Eligible Site Engineers: active site_engineer org members, not already active project members.
    const { data: orgMemberRows } = await supabase
      .from("organization_members")
      .select("user_id, role, status")
      .eq("organization_id", membership.organization_id)
      .eq("role", "site_engineer")
      .eq("status", "active");

    const activeMemberUserIds = new Set(
      team.filter((m) => m.status === "active").map((m) => m.userId)
    );

    let profiles: OrgMemberProfileRow[] = [];
    const orgEngineerIds = ((orgMemberRows ?? []) as unknown as OrgMemberRow[])
      .filter((m) => m.status === "active")
      .map((m) => m.user_id)
      .filter((uid) => !activeMemberUserIds.has(uid));

    if (orgEngineerIds.length > 0) {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url")
        .in("id", orgEngineerIds);
      profiles = (profileData ?? []) as unknown as OrgMemberProfileRow[];
    }

    eligible = profiles
      .map((p) => ({
        userId: p.id,
        fullName: p.full_name,
        email: p.email,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load the team">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <TeamList initialMembers={team} eligibleEngineers={eligible} projectId={projectId} />
  );
}
