import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ErrorBanner } from "@/components/ui/error-banner";
import { getBoqData } from "./actions";
import { BoqDashboard } from "./boq-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function BoqPage({ params }: PageProps) {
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
    .select("id, name, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    notFound();
  }

  if (project.organization_id !== membership.organization_id) {
    redirect("/dashboard/owner");
  }

  /*
   * 4. Load BOQ & Measurement Data
   */
  let data: Awaited<ReturnType<typeof getBoqData>>;
  try {
    data = await getBoqData(projectId);
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load the bill of quantities">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <BoqDashboard
      projectId={projectId}
      projectName={project.name}
      data={data}
    />
  );
}
