import { createClient } from "@/lib/supabase/server";

export interface ClientChangeOrder {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  cost_impact: number | null;
  schedule_impact_days: number | null;
  status: string;
  client_response: string | null;
  response_notes: string | null;
  responded_at: string | null;
  created_at: string;
}

export async function getClientChangeOrders(
  projectId: string,
): Promise<ClientChangeOrder[]> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Unable to authenticate client.");
  }

  // RLS controls which change orders the client can see
  // (non-draft, change_orders visibility enabled for the project).
  const { data: changeOrders, error: changeOrdersError } = await supabase
    .from("change_orders")
    .select(
      `
          id,
          project_id,
          title,
          description,
          cost_impact,
          schedule_impact_days,
          status,
          client_response,
          response_notes,
          responded_at,
          created_at
        `,
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (changeOrdersError) {
    console.error("Client change orders lookup failed:", changeOrdersError);

    throw new Error("Unable to load project change orders.");
  }

  return (changeOrders ?? []) as ClientChangeOrder[];
}