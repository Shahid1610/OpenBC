import { createClient } from "@/lib/supabase/server";

export interface ClientDocument {
  id: string;
  project_id: string;
  category: string;
  file_name: string;
  storage_path: string;
  version: number;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function getClientDocuments(
  projectId: string,
): Promise<ClientDocument[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("documents")
    .select(
      `
        id,
        project_id,
        category,
        file_name,
        storage_path,
        version,
        status,
        published_at,
        created_at,
        updated_at
      `,
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Documents lookup failed:", error);
    throw new Error("Unable to load documents.");
  }

  return data ?? [];
}
