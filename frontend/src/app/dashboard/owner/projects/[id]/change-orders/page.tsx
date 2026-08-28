import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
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
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: changeOrders } = await supabase
    .from("change_orders")
    .select(
      "id, project_id, title, description, status, cost_impact, schedule_impact_days, created_by, client_id, client_response, responded_at, response_notes, created_at, updated_at"
    )
    .eq("project_id", id)
    .order("created_at", { ascending: false });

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

  const enrichedOrders = orderList.map((order) => ({
    ...order,
    creator_name: profileMap.get(order.created_by ?? "") ?? null,
    client_name: clientMap.get(order.client_id ?? "") ?? null,
  }));

  return (
    <ChangeOrderList
      projectId={id}
      initialOrders={enrichedOrders}
    />
  );
}
