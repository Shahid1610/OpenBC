import { createClient } from "@/lib/supabase/server";

export interface ClientIssue {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  due_date: string | null;
  resolution_notes: string | null;
  client_visible: boolean;
  created_at: string;
  updated_at: string;
}

export async function getClientIssues(
  projectId: string,
): Promise<ClientIssue[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("issues")
    .select(
      `
        id,
        project_id,
        title,
        description,
        priority,
        status,
        due_date,
        resolution_notes,
        client_visible,
        created_at,
        updated_at
      `,
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Client issues lookup failed:", error);
    throw new Error("Unable to load project issues.");
  }

  return data ?? [];
}
