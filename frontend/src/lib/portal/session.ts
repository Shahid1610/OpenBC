import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ClientSession {
  client_id: string;
  project_id: string;
  expires_at: string;
  revoked_at: string | null;
}

export async function getClientSession(): Promise<ClientSession> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: clientSession, error: sessionError } = await supabase
    .from("client_sessions")
    .select("client_id, project_id, expires_at, revoked_at")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    console.error("Client session lookup failed:", sessionError);
    throw new Error("Unable to load client session.");
  }

  if (!clientSession) {
    throw new Error("No active client session.");
  }

  return clientSession;
}
