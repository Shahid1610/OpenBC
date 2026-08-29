import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { SiteUpdateList } from "./site-update-list";

interface SiteUpdateRow {
  id: string;
  project_id: string;
  author_id: string;
  update_date: string;
  summary: string | null;
  work_completed: string | null;
  work_in_progress: string | null;
  delays: string | null;
  issues_text: string | null;
  weather: string | null;
  worker_count: number | null;
  status: string;
  submitted_at: string | null;
  hidden_from_client: boolean;
  last_edited_at: string | null;
  last_edited_by: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

export default async function SiteUpdatesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: siteUpdates } = await supabase
    .from("site_updates")
    .select(
      "id, project_id, author_id, update_date, summary, work_completed, work_in_progress, delays, issues_text, weather, worker_count, status, submitted_at, hidden_from_client, last_edited_at, last_edited_by, created_at, updated_at"
    )
    .eq("project_id", id)
    .order("update_date", { ascending: false });

  const updateList = (siteUpdates ?? []) as unknown as SiteUpdateRow[];

  const profileIds = [
    ...new Set(
      updateList
        .flatMap((u) => [u.author_id, u.last_edited_by])
        .filter(Boolean)
    ),
  ] as string[];

  let profiles: ProfileRow[] = [];
  if (profileIds.length > 0) {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);
    profiles = (data ?? []) as unknown as ProfileRow[];
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));

  const enrichedUpdates = updateList.map((update) => ({
    ...update,
    author_name: profileMap.get(update.author_id) ?? null,
    last_edited_by_name: update.last_edited_by
      ? profileMap.get(update.last_edited_by) ?? null
      : null,
  }));

  return (
    <SiteUpdateList
      projectId={id}
      initialUpdates={enrichedUpdates}
    />
  );
}
