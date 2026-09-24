import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBoqData } from "./actions";
import { BoqDashboard } from "./boq-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
  searchParams: Promise<{
    logItem?: string;
  }>;
};

export default async function BoqPage({ params, searchParams }: PageProps) {
  const { projectId } = await params;
  const { logItem } = await searchParams;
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

  const data = await getBoqData(projectId);

  return (
    <BoqDashboard
      projectId={projectId}
      projectName={project.name}
      data={data}
      initialLogItemId={logItem}
    />
  );
}
