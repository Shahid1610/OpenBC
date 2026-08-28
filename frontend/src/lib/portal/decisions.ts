import { createClient } from "@/lib/supabase/server";

export interface ClientDecisionOption {
  id: string;
  decision_id: string;
  label: string;
  description: string | null;
  price_impact: number | null;
  schedule_impact_days: number | null;
  sequence: number;
}

export interface ClientDecisionResponse {
  id: string;
  decision_id: string;
  selected_option_id: string | null;
  response_notes: string | null;
  responded_at: string;
}

export interface ClientDecision {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  options: ClientDecisionOption[];
  response: ClientDecisionResponse | null;
}

export async function getClientDecisions(
  projectId: string,
): Promise<ClientDecision[]> {
  const supabase = await createClient();

  // Get the authenticated client session so we can
  // identify the client's own responses.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Unable to authenticate client.");
  }

  const { data: clientSession, error: sessionError } = await supabase
    .from("client_sessions")
    .select("client_id")
    .eq("user_id", user.id)
    .eq("project_id", projectId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    console.error("Client session lookup failed:", sessionError);

    throw new Error("Unable to verify client session.");
  }

  if (!clientSession) {
    throw new Error("No active client session.");
  }

  // RLS controls which decisions the client can see.
  const { data: decisions, error: decisionsError } = await supabase
    .from("decisions")
    .select(
      `
          id,
          project_id,
          title,
          description,
          due_date,
          status,
          created_at,
          updated_at
        `,
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (decisionsError) {
    console.error("Client decisions lookup failed:", decisionsError);

    throw new Error("Unable to load project decisions.");
  }

  if (!decisions || decisions.length === 0) {
    return [];
  }

  const decisionIds = decisions.map((decision) => decision.id);

  // RLS controls which options are visible for the
  // client's accessible decisions.
  const { data: options, error: optionsError } = await supabase
    .from("decision_options")
    .select(
      `
          id,
          decision_id,
          label,
          description,
          price_impact,
          schedule_impact_days,
          sequence
        `,
    )
    .in("decision_id", decisionIds)
    .order("sequence", { ascending: true });

  if (optionsError) {
    console.error("Decision options lookup failed:", optionsError);

    throw new Error("Unable to load decision options.");
  }

  // RLS allows the client to read only responses
  // belonging to the client's own client_id.
  const { data: responses, error: responsesError } = await supabase
    .from("decision_responses")
    .select(
      `
          id,
          decision_id,
          selected_option_id,
          response_notes,
          responded_at
        `,
    )
    .eq("responded_by_client_id", clientSession.client_id)
    .in("decision_id", decisionIds)
    .order("responded_at", { ascending: false });

  if (responsesError) {
    console.error("Decision responses lookup failed:", responsesError);

    throw new Error("Unable to load decision responses.");
  }

  return decisions.map((decision) => {
    const decisionOptions = (options ?? [])
      .filter((option) => option.decision_id === decision.id)
      .sort((a, b) => a.sequence - b.sequence);

    const decisionResponse =
      (responses ?? []).find(
        (response) => response.decision_id === decision.id,
      ) ?? null;

    return {
      ...decision,
      options: decisionOptions,
      response: decisionResponse,
    };
  });
}
