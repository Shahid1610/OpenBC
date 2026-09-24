import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPhasesMilestonesData } from "./actions";
import { PhasesMilestonesDashboard } from "./phases-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function PhasesMilestonesPage({ params }: PageProps) {
  const { projectId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/dashboard");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    notFound();
  }

  if (project.organization_id !== membership.organization_id) {
    redirect("/dashboard/owner");
  }

  const data = await getPhasesMilestonesData(projectId);

  return (
    <PhasesMilestonesDashboard
      projectId={projectId}
      projectName={project.name}
      data={data}
    />
  );
}