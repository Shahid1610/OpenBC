import { createClient } from "@/lib/supabase/server";

export interface ClientSiteUpdate {
  id: string;
  project_id: string;
  update_date: string;
  summary: string | null;
  work_completed: string | null;
  work_in_progress: string | null;
  issues_text: string | null;
  delays: string | null;
  weather: string | null;
  worker_count: number | null;
  status: string;
  submitted_at: string | null;
}

export async function getClientSiteUpdates(
  projectId: string,
): Promise<ClientSiteUpdate[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("site_updates")
    .select(
      `
        id,
        project_id,
        update_date,
        summary,
        work_completed,
        work_in_progress,
        issues_text,
        delays,
        weather,
        worker_count,
        status,
        submitted_at
      `,
    )
    .eq("project_id", projectId)
    .order("update_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Site updates lookup failed:", error);
    throw new Error("Unable to load site updates.");
  }

  return data ?? [];
}
