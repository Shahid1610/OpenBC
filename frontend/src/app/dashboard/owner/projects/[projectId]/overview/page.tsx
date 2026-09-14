import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";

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
    default:
      return "bg-zinc-100 text-zinc-800";
  }
}

function milestoneStatusColor(status: string) {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "in_progress":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
    case "not_started":
      return "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-500";
    case "on_hold":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
    default:
      return "bg-zinc-100 text-zinc-800";
  }
}

function statusLabel(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type PageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function ProjectOverviewPage({
  params,
}: PageProps) {
  const { projectId } = await params;
  const supabase = await createClient();

  /*
   * 1. Auth check
   */
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  /*
   * 2. Organization Membership check
   */
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/dashboard");
  }

  /*
   * 3. Project Validation
   */
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    notFound();
  }

  if (project.organization_id !== membership.organization_id) {
    redirect("/dashboard/owner");
  }

  const { data: phases } = await supabase
    .from("phases")
    .select("id, name, sequence")
    .eq("project_id", projectId)
    .order("sequence");

  const phaseList = phases ?? [];

  const { data: milestones } = await supabase
    .from("milestones")
    .select("id, phase_id, name, status, progress, weight, sequence")
    .eq("project_id", projectId)
    .order("sequence");

  const milestoneList = milestones ?? [];

  const milestonesByPhase = new Map<string, typeof milestoneList>();
  for (const ms of milestoneList) {
    const arr = milestonesByPhase.get(ms.phase_id) ?? [];
    arr.push(ms);
    milestonesByPhase.set(ms.phase_id, arr);
  }

  return (
    <div className="space-y-6">
      {/* Project header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl">{project.name}</CardTitle>
              {project.address && (
                <p className="text-sm text-muted-foreground mt-1">{project.address}</p>
              )}
            </div>
            <Badge variant="secondary" className={`shrink-0 ${statusColor(project.status)}`}>
              {statusLabel(project.status)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {project.description && (
            <p className="text-sm text-muted-foreground">{project.description}</p>
          )}

          <div className="flex gap-6 text-sm">
            {project.start_date && (
              <div>
                <span className="text-muted-foreground">Start: </span>
                <span className="font-medium">{new Date(project.start_date).toLocaleDateString()}</span>
              </div>
            )}
            {project.target_completion_date && (
              <div>
                <span className="text-muted-foreground">Target: </span>
                <span className="font-medium">{new Date(project.target_completion_date).toLocaleDateString()}</span>
              </div>
            )}
          </div>

          <Progress value={project.progress_percentage}>
            <ProgressLabel>Progress</ProgressLabel>
            <ProgressValue />
          </Progress>
          <p className="text-xs text-muted-foreground">
            {project.progress_percentage.toFixed(1)}% complete (computed from milestones)
          </p>
        </CardContent>
      </Card>

      {/* Phases & milestones */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Phases & Milestones</h2>

        {phaseList.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            No phases defined yet.
          </div>
        ) : (
          <div className="space-y-3">
            {phaseList.map((phase) => {
              const phaseMilestones = milestonesByPhase.get(phase.id) ?? [];
              return (
                <Card key={phase.id}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{phase.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {phaseMilestones.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No milestones</p>
                    ) : (
                      <div className="space-y-3">
                        {phaseMilestones.map((ms) => (
                          <div key={ms.id} className="flex items-center justify-between gap-4 rounded-md border p-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium truncate">{ms.name}</span>
                                <Badge variant="secondary" className={`text-xs ${milestoneStatusColor(ms.status)}`}>
                                  {statusLabel(ms.status)}
                                </Badge>
                              </div>
                              <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                                <span>Weight: {ms.weight}%</span>
                                <span>Progress: {ms.progress}%</span>
                              </div>
                            </div>
                            <div className="w-32 shrink-0">
                              <Progress value={ms.progress}>
                                <ProgressValue />
                              </Progress>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
