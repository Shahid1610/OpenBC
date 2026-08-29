import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationList } from "./notification-list";
import BackToDashboard from "@/components/shared/back-to-dashboard";

interface NotificationRow {
  id: string;
  organization_id: string;
  project_id: string | null;
  recipient_user_id: string | null;
  recipient_client_id: string | null;
  recipient_type: string;
  title: string;
  body: string | null;
  type: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

interface ProjectRow {
  id: string;
  name: string;
}

export default async function NotificationsPage() {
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

  const { data: rows, error } = await supabase
    .from("notifications")
    .select(
      "id, organization_id, project_id, recipient_user_id, recipient_client_id, recipient_type, title, body, type, related_entity_type, related_entity_id, read_at, created_at"
    )
    .eq("recipient_user_id", user.id)
    .eq("recipient_type", "owner")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return <NotificationList initialNotifications={[]} projectNames={{}} />;
  }

  const notifications = (rows ?? []) as unknown as NotificationRow[];

  const projectIds = [
    ...new Set(notifications.map((n) => n.project_id).filter(Boolean)),
  ] as string[];

  let projectNames: Record<string, string> = {};
  if (projectIds.length > 0 && membership) {
    const { data: projectData } = await supabase
      .from("projects")
      .select("id, name")
      .in("id", projectIds)
      .eq("organization_id", membership.organization_id);
    projectNames = {};
    for (const p of (projectData ?? []) as unknown as ProjectRow[]) {
      projectNames[p.id] = p.name;
    }
  }

  return (
    <div className="space-y-4">
      <BackToDashboard />
      <NotificationList
        initialNotifications={notifications}
        projectNames={projectNames}
      />
    </div>
  );
}
