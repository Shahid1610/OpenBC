import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!id) {
    return NextResponse.json({ error: "Invalid media ID." }, { status: 400 });
  }

  const supabase = await createClient();

  // 1. Verify the authenticated user.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // 2. Find the requested media record.
  //
  // Client RLS remains an authorization boundary:
  // only media that the authenticated client is allowed
  // to SELECT should be returned here.
  const { data: media, error: mediaError } = await supabase
    .from("media")
    .select(
      `
        id,
        project_id,
        storage_path,
        file_name,
        mime_type,
        visibility,
        hidden_from_client
      `,
    )
    .eq("id", id)
    .eq("visibility", "client_visible")
    .eq("hidden_from_client", false)
    .single();

  if (mediaError || !media) {
    console.error("Media lookup failed:", mediaError);

    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }

  // 3. Verify the client has an active session
  //    for the media's project.
  const { data: clientSession, error: sessionError } = await supabase
    .from("client_sessions")
    .select("project_id")
    .eq("user_id", user.id)
    .eq("project_id", media.project_id)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    console.error("Client session lookup failed:", sessionError);

    return NextResponse.json(
      { error: "Unable to verify access." },
      { status: 500 },
    );
  }

  if (!clientSession) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  // 4. Verify that Photos are enabled for this project.
  const { data: visibility, error: visibilityError } = await supabase
    .from("project_visibility_settings")
    .select("photos")
    .eq("project_id", media.project_id)
    .maybeSingle();

  if (visibilityError) {
    console.error("Photo visibility lookup failed:", visibilityError);

    return NextResponse.json(
      { error: "Unable to verify media visibility." },
      { status: 500 },
    );
  }

  if (!visibility?.photos) {
    return NextResponse.json(
      { error: "Photo is not available." },
      { status: 404 },
    );
  }

  // 5. Generate a short-lived signed URL for the
  //    private project-media Storage object.
  const { data: signedUrl, error: signedUrlError } = await supabase.storage
    .from("project-media")
    .createSignedUrl(media.storage_path, 60);

  if (signedUrlError || !signedUrl?.signedUrl) {
    console.error("Media signed URL generation failed:", signedUrlError);

    return NextResponse.json(
      { error: "Unable to access photo." },
      { status: 500 },
    );
  }

  // 6. Redirect to the temporary signed URL.
  return NextResponse.redirect(signedUrl.signedUrl);
}
