import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { DocumentList } from "./document-list";

const DOCUMENTS_BUCKET = "project-documents";
const SIGNED_URL_EXPIRY = 3600;

interface DocumentRow {
  id: string;
  project_id: string;
  category: string;
  created_at: string;
  file_name: string;
  published_at: string | null;
  published_by: string | null;
  status: string;
  storage_path: string;
  updated_at: string;
  uploaded_by: string | null;
  version: number;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  const { data: documentRows, error } = await supabase
    .from("documents")
    .select(
      "id, project_id, category, created_at, file_name, published_at, published_by, status, storage_path, updated_at, uploaded_by, version"
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    notFound();
  }

  const rows = (documentRows ?? []) as unknown as DocumentRow[];

  const profileIds = [
    ...new Set(
      rows.flatMap((d) => [d.uploaded_by, d.published_by]).filter(Boolean)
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

  const enriched = await Promise.all(
    rows.map(async (doc) => {
      let signedUrl: string | null = null;
      if (doc.storage_path) {
        const { data } = await supabase.storage
          .from(DOCUMENTS_BUCKET)
          .createSignedUrl(doc.storage_path, SIGNED_URL_EXPIRY);
        signedUrl = data?.signedUrl ?? null;
      }

      return {
        ...doc,
        uploader_name: doc.uploaded_by
          ? profileMap.get(doc.uploaded_by) ?? null
          : null,
        publisher_name: doc.published_by
          ? profileMap.get(doc.published_by) ?? null
          : null,
        signed_url: signedUrl,
      };
    })
  );

  return <DocumentList projectId={projectId} initialDocuments={enriched} />;
}
