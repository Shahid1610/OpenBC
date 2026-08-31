"use server";

import { getClientSession } from "@/lib/portal/session";
import { createClient } from "@/lib/supabase/server";

interface SubmitDecisionResponseInput {
  decisionId: string;
  selectedOptionId: string | null;
  responseNotes: string | null;
}

export async function submitDecisionResponse(
  input: SubmitDecisionResponseInput,
) {
  const decisionId = input.decisionId?.trim();
  const selectedOptionId = input.selectedOptionId?.trim() || null;
  const responseNotes = input.responseNotes?.trim() || null;

  if (!decisionId) {
    return {
      success: false,
      error: "Decision ID is required.",
    };
  }

  if (!selectedOptionId && !responseNotes) {
    return {
      success: false,
      error: "Please select an option or provide response notes.",
    };
  }

  const clientSession = await getClientSession();
  const supabase = await createClient();

  // ------------------------------------------------------------
  // Verify that the decision belongs to the client's project
  // and is currently available for a client response.
  // ------------------------------------------------------------

  const { data: decision, error: decisionError } = await supabase
    .from("decisions")
    .select("id, project_id, status")
    .eq("id", decisionId)
    .eq("project_id", clientSession.project_id)
    .in("status", ["sent_to_client", "responded"])
    .maybeSingle();

  if (decisionError) {
    console.error("Decision validation failed:", decisionError);

    return {
      success: false,
      error: "Unable to verify the decision.",
    };
  }

  if (!decision) {
    return {
      success: false,
      error: "This decision is not available for a response.",
    };
  }

  // ------------------------------------------------------------
  // If an option was selected, make sure it belongs to
  // this exact decision.
  // ------------------------------------------------------------

  if (selectedOptionId) {
    const { data: option, error: optionError } = await supabase
      .from("decision_options")
      .select("id")
      .eq("id", selectedOptionId)
      .eq("decision_id", decisionId)
      .maybeSingle();

    if (optionError) {
      console.error("Decision option validation failed:", optionError);

      return {
        success: false,
        error: "Unable to verify the selected option.",
      };
    }

    if (!option) {
      return {
        success: false,
        error: "Invalid decision option.",
      };
    }
  }

  // ------------------------------------------------------------
  // Prevent duplicate responses from this client.
  // ------------------------------------------------------------

  const { data: existingResponse, error: existingError } = await supabase
    .from("decision_responses")
    .select("id")
    .eq("decision_id", decisionId)
    .eq("responded_by_client_id", clientSession.client_id)
    .limit(1)
    .maybeSingle();

  if (existingError) {
    console.error("Existing response lookup failed:", existingError);

    return {
      success: false,
      error: "Unable to check your existing response.",
    };
  }

  if (existingResponse) {
    return {
      success: false,
      error: "You have already responded to this decision.",
    };
  }

  // ------------------------------------------------------------
  // Submit response through the respond_to_decision RPC.
  //
  // The RPC (SECURITY DEFINER) verifies:
  // - the decision exists and status is sent_to_client/responded
  // - this user has an active client session on the decision's project
  // - the client has not already responded to this decision
  // - the selected option (if any) belongs to this exact decision
  // responded_at is set server-side (now()), not client-supplied.
  // ------------------------------------------------------------

  const { error: insertError } = await supabase.rpc("respond_to_decision", {
    p_decision_id: decisionId,
    p_selected_option_id: selectedOptionId,
    p_notes: responseNotes,
  });

  if (insertError) {
    console.error("Decision response submission failed:", insertError);

    return {
      success: false,
      error: "Unable to submit your response.",
    };
  }

  return {
    success: true,
  };
}

interface SubmitChangeOrderResponseInput {
  changeOrderId: string;
  response: "approved" | "rejected";
  responseNotes: string | null;
}

export async function submitChangeOrderResponse(
  input: SubmitChangeOrderResponseInput,
) {
  const changeOrderId = input.changeOrderId?.trim();
  const responseNotes = input.responseNotes?.trim() || null;

  if (!changeOrderId) {
    return {
      success: false,
      error: "Change order ID is required.",
    };
  }

  if (input.response !== "approved" && input.response !== "rejected") {
    return {
      success: false,
      error: "Response must be approved or rejected.",
    };
  }

  const clientSession = await getClientSession();
  const supabase = await createClient();

  // ------------------------------------------------------------
  // Verify the change order is with the client (pending response)
  // and belongs to the client's project.
  // ------------------------------------------------------------

  const { data: changeOrder, error: changeOrderError } = await supabase
    .from("change_orders")
    .select("id, project_id, status")
    .eq("id", changeOrderId)
    .eq("project_id", clientSession.project_id)
    .eq("status", "pending_client")
    .maybeSingle();

  if (changeOrderError) {
    console.error("Change order validation failed:", changeOrderError);

    return {
      success: false,
      error: "Unable to verify the change order.",
    };
  }

  if (!changeOrder) {
    return {
      success: false,
      error: "This change order is not available for a response.",
    };
  }

  // ------------------------------------------------------------
  // Submit response.
  //
  // The existing RLS policy also verifies:
  // - this client can access the project
  // - the change order is currently status = 'pending_client'
  // ------------------------------------------------------------

  const { error: updateError } = await supabase.rpc(
    "respond_to_change_order",
    {
      p_change_order_id: changeOrderId,
      p_response: input.response,
      p_notes: responseNotes,
    },
  );

  if (updateError) {
    console.error("Change order response submission failed:", updateError);

    return {
      success: false,
      error: "Unable to submit your response.",
    };
  }

  return {
    success: true,
  };
}
