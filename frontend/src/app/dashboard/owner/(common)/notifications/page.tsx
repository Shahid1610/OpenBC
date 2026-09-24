import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { NotificationList } from "./notification-list";
import BackToDashboard from "@/components/shared/back-to-dashboard";

const PAGE_SIZE = 20;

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

type PageProps = {
  searchParams: Promise<{
    page?: string;
  }>;
};

export default async function NotificationsPage({ searchParams }: PageProps) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const queryParams = await searchParams;
  const pageParam = Number(queryParams.page);
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single();

  const emptyProjectNames: Record<string, string> = {};
  let notifications: NotificationRow[] = [];
  let projectNames: Record<string, string> = emptyProjectNames;
  let totalCount = 0;
  let unreadCount = 0;
  let safePage = 1;
  let loadError: unknown = null;

  try {
    const { count: total } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "owner");
    totalCount = total ?? 0;

    const { count: unread } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "owner")
      .is("read_at", null);
    unreadCount = unread ?? 0;

    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    safePage = Math.min(page, totalPages);

    const { data: rows, error } = await supabase
      .from("notifications")
      .select(
        "id, organization_id, project_id, recipient_user_id, recipient_client_id, recipient_type, title, body, type, related_entity_type, related_entity_id, read_at, created_at"
      )
      .eq("recipient_user_id", user.id)
      .eq("recipient_type", "owner")
      .order("created_at", { ascending: false })
      .range((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE - 1);

    if (error) {
      throw new Error(friendlyDbError(error, "Failed to load notifications."));
    }

    notifications = (rows ?? []) as unknown as NotificationRow[];

    const projectIds = [
      ...new Set(notifications.map((n) => n.project_id).filter(Boolean)),
    ] as string[];

    if (projectIds.length > 0 && membership) {
      const { data: projectData, error: projectError } = await supabase
        .from("projects")
        .select("id, name")
        .in("id", projectIds)
        .eq("organization_id", membership.organization_id);

      if (projectError) {
        throw new Error(
          friendlyDbError(projectError, "Failed to load project names.")
        );
      }

      projectNames = {};
      for (const p of (projectData ?? []) as unknown as ProjectRow[]) {
        projectNames[p.id] = p.name;
      }
    }
  } catch (error) {
    loadError = error;
  }

  if (loadError) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load notifications">
          {loadError instanceof Error
            ? loadError.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <BackToDashboard />
      <NotificationList
        initialNotifications={notifications}
        projectNames={projectNames}
        page={safePage}
        totalPages={totalPages}
        unreadTotal={unreadCount}
      />
    </div>
  );
}