import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ErrorBanner } from "@/components/ui/error-banner";
import { getProcurementData } from "./actions";
import { ProcurementDashboard } from "./procurement-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
  searchParams: Promise<{
    newMr?: string;
    boqItemId?: string;
    materialId?: string;
    quantity?: string;
    unit?: string;
  }>;
};

export default async function ProcurementPage({ params, searchParams }: PageProps) {
  const { projectId } = await params;
  const sp = await searchParams;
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
   * 2. Owner Membership check
   */
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("role", "owner")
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
   * 4. Load Procurement Data
   */
  let data: Awaited<ReturnType<typeof getProcurementData>>;
  try {
    data = await getProcurementData(projectId);
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load procurement">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <ProcurementDashboard
      projectId={projectId}
      projectName={project.name}
      data={data}
      canApprove={true}
      initialBoqItemId={sp?.newMr === "1" ? sp.boqItemId || null : null}
      initialMaterialId={sp?.newMr === "1" ? sp.materialId || null : null}
      initialQuantity={sp?.newMr === "1" ? sp.quantity || null : null}
      initialUnit={sp?.newMr === "1" ? sp.unit || null : null}
    />
  );
}
