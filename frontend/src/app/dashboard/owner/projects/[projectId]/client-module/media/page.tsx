import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { MediaGallery } from "./media-gallery";

const MEDIA_BUCKET = "project-media";
const SIGNED_URL_EXPIRY = 3600;

interface MediaRow {
  id: string;
  project_id: string;
  related_entity_type: string;
  related_entity_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  caption: string | null;
  uploaded_by: string | null;
  captured_at: string | null;
  latitude: number | null;
  longitude: number | null;
  visibility: string;
  hidden_from_client: boolean;
  created_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

export default async function MediaPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  const { data: mediaRows, error } = await supabase
    .from("media")
    .select(
      "id, project_id, related_entity_type, related_entity_id, storage_path, file_name, mime_type, caption, uploaded_by, captured_at, latitude, longitude, visibility, hidden_from_client, created_at"
    )
    .eq("project_id", projectId)
    .eq("related_entity_type", "project")
    .order("created_at", { ascending: false });

  if (error) {
    notFound();
  }

  const rows = (mediaRows ?? []) as unknown as MediaRow[];

  const profileIds = [
    ...new Set(rows.map((m) => m.uploaded_by).filter(Boolean)),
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
    rows.map(async (media) => {
      let signedUrl: string | null = null;
      if (media.storage_path) {
        const { data } = await supabase.storage
          .from(MEDIA_BUCKET)
          .createSignedUrl(media.storage_path, SIGNED_URL_EXPIRY);
        signedUrl = data?.signedUrl ?? null;
      }

      return {
        ...media,
        uploader_name: media.uploaded_by
          ? profileMap.get(media.uploaded_by) ?? null
          : null,
        signed_url: signedUrl,
      };
    })
  );

  return <MediaGallery projectId={projectId} initialMedia={enriched} />;
}
