import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { DecisionList } from "./decision-list";

interface DecisionRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_by: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

interface OptionRow {
  id: string;
  decision_id: string;
  label: string;
  description: string | null;
  sequence: number;
  price_impact: number | null;
  schedule_impact_days: number | null;
}

interface ResponseRow {
  id: string;
  decision_id: string;
  responded_by_client_id: string;
  selected_option_id: string | null;
  response_notes: string | null;
  responded_at: string;
  clients: { name: string } | null;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

interface EnrichedDecision extends DecisionRow {
  creator_name: string | null;
  options: OptionRow[];
  response: {
    id: string;
    client_name: string | null;
    selected_option: { id: string; label: string } | null;
    response_notes: string | null;
    responded_at: string;
  } | null;
}

export default async function DecisionsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  let enrichedDecisions: EnrichedDecision[] = [];

  try {
    const { data: decisions, error } = await supabase
      .from("decisions")
      .select("id, title, description, status, created_by, due_date, created_at, updated_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(
        friendlyDbError(error, "Couldn't load decisions. Please try again.")
      );
    }

    const decisionList = (decisions ?? []) as unknown as DecisionRow[];

    // Fetch options for all decisions
    const decisionIds = decisionList.map((d) => d.id);
    let allOptions: OptionRow[] = [];
    if (decisionIds.length > 0) {
      const { data: options } = await supabase
        .from("decision_options")
        .select("id, decision_id, label, description, sequence, price_impact, schedule_impact_days")
        .in("decision_id", decisionIds)
        .order("sequence");
      allOptions = (options ?? []) as unknown as OptionRow[];
    }

    // Fetch responses for all decisions
    let allResponses: ResponseRow[] = [];
    if (decisionIds.length > 0) {
      const { data: responses } = await supabase
        .from("decision_responses")
        .select("id, decision_id, responded_by_client_id, selected_option_id, response_notes, responded_at, clients(name)")
        .in("decision_id", decisionIds);
      allResponses = (responses ?? []) as unknown as ResponseRow[];
    }

    // Fetch creator names from profiles
    const creatorIds = [...new Set(decisionList.map((d) => d.created_by).filter(Boolean))] as string[];
    let profiles: ProfileRow[] = [];
    if (creatorIds.length > 0) {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", creatorIds);
      profiles = (data ?? []) as unknown as ProfileRow[];
    }

    const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));

    // Assemble data
    enrichedDecisions = decisionList.map((decision) => {
      const options = allOptions
        .filter((o) => o.decision_id === decision.id)
        .sort((a, b) => a.sequence - b.sequence);

      const response = allResponses.find((r) => r.decision_id === decision.id) ?? null;

      let selectedOption: OptionRow | null = null;
      if (response?.selected_option_id) {
        selectedOption = options.find((o) => o.id === response.selected_option_id) ?? null;
      }

      return {
        ...decision,
        creator_name: profileMap.get(decision.created_by ?? "") ?? null,
        options,
        response: response
          ? {
              id: response.id,
              client_name: (response as unknown as { clients: { name: string } | null }).clients?.name ?? null,
              selected_option: selectedOption
                ? { id: selectedOption.id, label: selectedOption.label }
                : null,
              response_notes: response.response_notes,
              responded_at: response.responded_at,
            }
          : null,
      };
    });
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load decisions">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <DecisionList
      projectId={projectId}
      initialDecisions={enrichedDecisions}
    />
  );
}
