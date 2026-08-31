import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { IconPlus } from "@tabler/icons-react";

interface Project {
  id: string;
  name: string;
  code: string | null;
  status: string;
  progress_percentage: number;
}

interface ProjectsData {
  orgName: string;
  projects: Project[];
  blockedTasks: number;
  overdueTasks: number;
  openIssues: number;
}

async function getProjects(): Promise<ProjectsData> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, organizations(name)")
    .eq("user_id", user.id)
    .single();

  if (membershipError || !membership) {
    return { orgName: "", projects: [], blockedTasks: 0, overdueTasks: 0, openIssues: 0 };
  }

  const orgId = membership.organization_id;
  const orgName = (membership.organizations as unknown as { name: string })?.name ?? "";

  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id, name, code, status, progress_percentage")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });

  const projectList = projects ?? [];
  if (projectsError) {
    console.error("Error fetching projects:", projectsError);
    return { orgName, projects: [], blockedTasks: 0, overdueTasks: 0, openIssues: 0 };
  }
  if (projectList.length === 0) {
    return { orgName, projects: [], blockedTasks: 0, overdueTasks: 0, openIssues: 0 };
  }

  const projectIds = projectList.map((p) => p.id);
  const today = new Date().toISOString().split("T")[0];

  const { count: blockedCount } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .in("project_id", projectIds)
    .eq("status", "blocked");

  const { count: overdueCount } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .in("project_id", projectIds)
    .lt("due_date", today)
    .not("status", "in", "(completed,cancelled)");

  const { count: openIssuesCount } = await supabase
    .from("issues")
    .select("id", { count: "exact", head: true })
    .in("project_id", projectIds)
    .eq("status", "open");

  return {
    orgName,
    projects: projectList,
    blockedTasks: blockedCount ?? 0,
    overdueTasks: overdueCount ?? 0,
    openIssues: openIssuesCount ?? 0,
  };
}

function statusColor(status: string) {
  switch (status) {
    case "active":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "planning":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
    case "on_hold":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
    case "completed":
      return "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400";
    case "cancelled":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    case "archived":
      return "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-500";
    default:
      return "bg-zinc-100 text-zinc-800";
  }
}

function statusLabel(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function ProjectsPage() {
  const { projects, blockedTasks, overdueTasks, openIssues } = await getProjects();

  const hasAttention =
    blockedTasks > 0 || overdueTasks > 0 || openIssues > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Projects</h2>
          <p className="text-muted-foreground mt-1">
            {projects.length} project{projects.length !== 1 ? "s" : ""} in your organization
          </p>
        </div>
        <Link href="/dashboard/owner/projects/new">
          <Button>
            <IconPlus className="h-4 w-4 mr-2" />
            New Project
          </Button>
        </Link>
      </div>

      {/* Needs attention strip */}
      <div
        className={`flex items-center gap-6 rounded-lg border px-5 py-3 text-sm ${
          hasAttention
            ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
            : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
        }`}
      >
        <span className="font-medium text-muted-foreground">Needs attention</span>
        <Badge
          variant="secondary"
          className={blockedTasks > 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800" : ""}
        >
          {blockedTasks} blocked task{blockedTasks !== 1 ? "s" : ""}
        </Badge>
        <Badge
          variant="secondary"
          className={overdueTasks > 0 ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800" : ""}
        >
          {overdueTasks} overdue task{overdueTasks !== 1 ? "s" : ""}
        </Badge>
        <Badge
          variant="secondary"
          className={openIssues > 0 ? "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 border-orange-200 dark:border-orange-800" : ""}
        >
          {openIssues} open issue{openIssues !== 1 ? "s" : ""}
        </Badge>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <p className="text-lg font-medium text-muted-foreground">No projects yet</p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Projects created in your organization will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/owner/projects/${project.id}/overview`}
            >
              <div className="rounded-lg border bg-card p-5 shadow-sm transition-colors hover:bg-accent/50 cursor-pointer">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{project.name}</p>
                    {project.code && (
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {project.code}
                      </p>
                    )}
                  </div>
                  <Badge variant="secondary" className={`shrink-0 ${statusColor(project.status)}`}>
                    {statusLabel(project.status)}
                  </Badge>
                </div>
                <div className="mt-4">
                  <Progress value={project.progress_percentage}>
                    <ProgressLabel>Progress</ProgressLabel>
                    <ProgressValue />
                  </Progress>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {project.progress_percentage.toFixed(0)}% complete
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
