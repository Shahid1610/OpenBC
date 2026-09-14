import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function PhasesMilestonesPage({ params }: PageProps) {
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          Phases &amp; Milestones
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Track project phases and key milestones for {project.name}. Create
          phases, add milestones, and monitor progress.
        </p>
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-400">
          Module under construction
        </div>
      </div>
    </div>
  );
}