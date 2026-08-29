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
    return NextResponse.json(
      { error: "Invalid document ID." },
      { status: 400 },
    );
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

  // 2. Find the document through RLS.
  //
  // The database policy is responsible for ensuring that the
  // authenticated user can actually read this document.
  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select(
      `
        id,
        project_id,
        file_name,
        storage_path,
        status
      `,
    )
    .eq("id", id)
    .eq("status", "published")
    .single();

  if (documentError || !document) {
    console.error("Document lookup failed:", documentError);

    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  // 3. Verify the client has an active session for this project.
  const { data: clientSession, error: sessionError } = await supabase
    .from("client_sessions")
    .select("project_id")
    .eq("user_id", user.id)
    .eq("project_id", document.project_id)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();

  if (sessionError || !clientSession) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  // 4. Verify that document visibility is enabled for this project.
  const { data: visibility, error: visibilityError } = await supabase
    .from("project_visibility_settings")
    .select("documents")
    .eq("project_id", document.project_id)
    .maybeSingle();

  if (visibilityError || !visibility?.documents) {
    return NextResponse.json(
      { error: "Document is not available." },
      { status: 404 },
    );
  }

  // 5. Generate a short-lived signed URL for the private file.
  const { data: signedUrl, error: signedUrlError } = await supabase.storage
    .from("project-documents")
    .createSignedUrl(document.storage_path, 60);

  if (signedUrlError || !signedUrl?.signedUrl) {
    console.error("Signed URL generation failed:", signedUrlError);

    return NextResponse.json(
      { error: "Unable to access document." },
      { status: 500 },
    );
  }

  // 6. Redirect the browser to the temporary signed URL.
  return NextResponse.redirect(signedUrl.signedUrl);
}
