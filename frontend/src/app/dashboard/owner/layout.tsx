import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEnabledModules, type EnabledModule } from "@/lib/server/modules/registry";
import { Sidebar } from "./_components/Sidebar";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
    .single();

  let enabledModules: EnabledModule[] = [];
  if (membership?.organization_id) {
    try {
      const [projectModules, orgModules] = await Promise.all([
        getEnabledModules(membership.organization_id, "project"),
        getEnabledModules(membership.organization_id, "org"),
      ]);
      enabledModules = [...projectModules, ...orgModules];
    } catch (err) {
      console.error("Failed to load enabled modules for sidebar:", err);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black">
      <Sidebar enabledModules={enabledModules} />
      <main className="lg:pl-64 min-h-screen pb-20 lg:pb-0">
        <div className="p-3 sm:p-4 lg:p-6">{children}</div>
      </main>
    </div>
  );
}
