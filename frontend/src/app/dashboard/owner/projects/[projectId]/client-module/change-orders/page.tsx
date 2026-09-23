import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { ChangeOrderList } from "./change-order-list";

interface ChangeOrderRow {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: string;
  cost_impact: number | null;
  schedule_impact_days: number | null;
  created_by: string | null;
  client_id: string | null;
  client_response: string | null;
  responded_at: string | null;
  response_notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

interface ClientRow {
  id: string;
  name: string;
}

export default async function ChangeOrdersPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  let enrichedOrders: Array<
    ChangeOrderRow & { creator_name: string | null; client_name: string | null }
  > = [];

  try {
    const { data: changeOrders, error } = await supabase
      .from("change_orders")
      .select(
        "id, project_id, title, description, status, cost_impact, schedule_impact_days, created_by, client_id, client_response, responded_at, response_notes, created_at, updated_at"
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(
        friendlyDbError(error, "Couldn't load change orders. Please try again.")
      );
    }

    const orderList = (changeOrders ?? []) as unknown as ChangeOrderRow[];

    // Fetch creator names
    const creatorIds = [
      ...new Set(orderList.map((o) => o.created_by).filter(Boolean)),
    ] as string[];
    let profiles: ProfileRow[] = [];
    if (creatorIds.length > 0) {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", creatorIds);
      profiles = (data ?? []) as unknown as ProfileRow[];
    }

    // Fetch client names
    const clientIds = [
      ...new Set(orderList.map((o) => o.client_id).filter(Boolean)),
    ] as string[];
    let clients: ClientRow[] = [];
    if (clientIds.length > 0) {
      const { data } = await supabase
        .from("clients")
        .select("id, name")
        .in("id", clientIds);
      clients = (data ?? []) as unknown as ClientRow[];
    }

    const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));
    const clientMap = new Map(clients.map((c) => [c.id, c.name]));

    enrichedOrders = orderList.map((order) => ({
      ...order,
      creator_name: profileMap.get(order.created_by ?? "") ?? null,
      client_name: clientMap.get(order.client_id ?? "") ?? null,
    }));
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load change orders">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <ChangeOrderList
      projectId={projectId}
      initialOrders={enrichedOrders}
    />
  );
}
