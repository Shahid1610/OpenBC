import { createClient } from "@/lib/supabase/server";

export interface ClientMedia {
  id: string;
  project_id: string;
  related_entity_type: string;
  related_entity_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  caption: string | null;
  captured_at: string | null;
  latitude: number | null;
  longitude: number | null;
  visibility: string;
  hidden_from_client: boolean;
  created_at: string;
}

export async function getClientMedia(
  projectId: string,
): Promise<ClientMedia[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("media")
    .select(
      `
        id,
        project_id,
        related_entity_type,
        related_entity_id,
        storage_path,
        file_name,
        mime_type,
        caption,
        captured_at,
        latitude,
        longitude,
        visibility,
        hidden_from_client,
        created_at
      `,
    )
    .eq("project_id", projectId)
    .order("captured_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Client media lookup failed:", error);
    throw new Error("Unable to load project photos.");
  }

  return data ?? [];
}
