import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteInventoryData } from "./actions";
import { InventoryDashboard } from "./inventory-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function SiteInventoryPage({ params }: PageProps) {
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
   * 4. Load Site Inventory Data
   */
  const data = await getSiteInventoryData(projectId);

  return (
    <InventoryDashboard
      projectId={projectId}
      projectName={project.name}
      materials={data.materials}
      stockItems={data.stockItems}
      transactions={data.transactions}
      crews={data.crews}
      workers={data.workers}
      tasks={data.tasks}
      phases={data.phases}
    />
  );
}
