"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  MilestoneRow,
  MilestoneStatus,
  MilestoneSource,
  MilestoneLog,
  PhaseMappingPill,
  PhasesMilestonesData,
  ProjectPhase,
} from "./types";

/* ------------------------------------------------------------------ */
/*  Auth context — mirrors the boq/cost-control getAuthContext pattern */
/* ------------------------------------------------------------------ */

async function getAuthContext(projectId: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be logged in.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    throw new Error("Active organization membership is required.");
  }

  const organizationId = membership.organization_id;
  const isOwner = membership.role === "owner";
  const isEngineer = membership.role === "site_engineer";

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id, progress_percentage, target_completion_date")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    throw new Error("Project not found.");
  }

  if (project.organization_id !== organizationId) {
    throw new Error("You do not have access to this project.");
  }

  return {
    supabase,
    user,
    organizationId,
    isOwner,
    isEngineer,
    project,
  };
}

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */

type DbMilestoneRow = {
  id: string;
  project_id: string;
  phase_id: string;
  name: string;
  description: string | null;
  sequence: number;
  weight: number | string;
  start_date: string | null;
  target_date: string | null;
  end_date: string | null;
  completion_date: string | null;
  progress: number | string;
  status: MilestoneStatus;
  boq_item_id: string | null;
  source: string;
  phase:
    | {
        name: string;
        sequence: number;
      }
    | Record<string, unknown>
    | null;
  boq_item:
    | {
        item_number: number;
        unit: string | null;
        agreed_quantity: number | string | null;
      }
    | Record<string, unknown>
    | null;
};

function normalizeJoin(
  row: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  return row ?? null;
}

export async function getPhasesMilestonesData(
  projectId: string
): Promise<PhasesMilestonesData> {
  const { supabase, user, isOwner, isEngineer, project } = await getAuthContext(projectId);

  const [phasesRes, milestonesRes, sectionsRes] = await Promise.all([
    supabase
      .from("phases")
      .select("id, name, description, sequence")
      .eq("project_id", projectId)
      .order("sequence", { ascending: true }),
    supabase
      .from("milestones")
      .select(
        `id, project_id, phase_id, name, description, sequence, weight,
         start_date, target_date, end_date, completion_date, progress, status,
         boq_item_id, source,
         phase:phases(name, sequence),
         boq_item:boq_items(item_number, unit, agreed_quantity, kind)`
      )
      .eq("project_id", projectId)
      .order("sequence", { ascending: true }),
    supabase
      .from("boq_sections")
      .select("category, phase_id")
      .eq("project_id", projectId)
      .not("phase_id", "is", null),
  ]);

  const phases: ProjectPhase[] =
    ((phasesRes.data as Array<{
      id: string;
      name: string;
      description: string | null;
      sequence: number;
    }> | null) ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      sequence: row.sequence,
    }));

  const phaseById = new Map(phases.map((p) => [p.id, p]));

  const rawMilestones = (milestonesRes.data as unknown as DbMilestoneRow[]) ?? [];
  const boqItemIds = rawMilestones
    .map((m) => m.boq_item_id)
    .filter((id): id is string => !!id);

  /* Measurement logs (asc — lets the UI compute running cumulative) */
  let logRows: Array<{
    id: string;
    boq_item_id: string;
    quantity_measured: number | string;
    note: string | null;
    logged_by: string;
    logged_at: string;
    profile?: Record<string, unknown> | null;
  }> = [];
  if (boqItemIds.length > 0) {
    const { data: logsData } = await supabase
      .from("boq_measurement_logs")
      .select(
        `id, boq_item_id, quantity_measured, note, logged_by, logged_at,
         profile:profiles(full_name, email)`
      )
      .in("boq_item_id", boqItemIds)
      .order("logged_at", { ascending: true });
    logRows = (logsData ?? []) as unknown as typeof logRows;
  }

  const logsByItem = new Map<string, MilestoneLog[]>();
  for (const l of logRows) {
    const profile = normalizeJoin(l.profile as unknown as Record<string, unknown> | null);
    const by =
      (profile && typeof profile.full_name === "string" && profile.full_name) ||
      (profile && typeof profile.email === "string" && profile.email) ||
      l.logged_by;
    const entry: MilestoneLog = {
      id: l.id,
      quantity_measured: Number(l.quantity_measured),
      note: l.note,
      logged_by: l.logged_by,
      logged_at: l.logged_at,
      by,
    };
    const list = logsByItem.get(l.boq_item_id) ?? [];
    list.push(entry);
    logsByItem.set(l.boq_item_id, list);
  }

  const milestones: MilestoneRow[] = rawMilestones.map((row) => {
    const phase = row.phase_id
      ? normalizeJoin((row.phase ?? null) as Record<string, unknown> | null)
      : null;
    const item = normalizeJoin((row.boq_item ?? null) as Record<string, unknown> | null);
    const logs = (row.boq_item_id ? logsByItem.get(row.boq_item_id) : undefined) ?? [];
    const measured = logs.reduce((sum, l) => sum + l.quantity_measured, 0);
    const lastWork = logs.length > 0 ? logs[logs.length - 1].logged_at : null;
    const phaseName =
      phase && typeof phase.name === "string"
        ? phase.name
        : phaseById.get(row.phase_id)?.name ?? "Unassigned";
    const phaseSequence =
      phase && typeof phase.sequence === "number"
        ? phase.sequence
        : phaseById.get(row.phase_id)?.sequence ?? Number.MAX_SAFE_INTEGER;
    const itemNumber =
      item && typeof item.item_number === "number" ? item.item_number : null;

    return {
      id: row.id,
      project_id: row.project_id,
      phase_id: row.phase_id,
      phaseName,
      phaseSequence,
      name: row.name,
      description: row.description,
      sequence: row.sequence,
      weight: Number(row.weight ?? 0),
      start_date: row.start_date,
      target_date: row.target_date,
      end_date: row.end_date,
      completion_date: row.completion_date,
      progress: Number(row.progress ?? 0),
      status: row.status,
      source: (row.source === "boq" ? "boq" : "manual") as MilestoneSource,
      boq_item_id: row.boq_item_id,
      code: itemNumber !== null ? `IT${itemNumber}` : null,
      unit: item && typeof item.unit === "string" ? item.unit : null,
      kind: item && typeof item.kind === "string" ? item.kind : null,
      agreed_quantity:
        item && item.agreed_quantity !== undefined && item.agreed_quantity !== null
          ? Number(item.agreed_quantity)
          : null,
      measured_quantity: measured,
      last_work_at: lastWork,
      logs,
    };
  });

  const variants = new Set(["not_started", "in_progress", "completed"]);
  const completed = milestones.filter((m) => m.status === "completed").length;
  const notStarted = milestones.filter(
    (m) => m.status === "not_started" || !variants.has(m.status)
  ).length;
  const inProgress = milestones.filter(
    (m) => m.status === "in_progress"
  ).length;
  const today = new Date().toISOString().slice(0, 10);
  const overdue = milestones.filter(
    (m) =>
      m.status !== "completed" &&
      m.target_date !== null &&
      m.target_date < today
  ).length;

  /* Category → phase pills from the live section mapping (never hardcoded). */
  const pillsRaw = (sectionsRes.data as Array<{
    category: string;
    phase_id: string;
  }> | null) ?? [];
  const seen = new Set<string>();
  const pills: PhaseMappingPill[] = [];
  for (const s of pillsRaw) {
    if (seen.has(s.category)) continue;
    seen.add(s.category);
    const phase = phaseById.get(s.phase_id);
    if (phase) pills.push({ category: s.category, phaseName: phase.name });
  }
  pills.sort((a, b) => a.phaseName.localeCompare(b.phaseName));

  return {
    project: {
      id: project.id,
      name: project.name,
      progress_percentage: Number(project.progress_percentage ?? 0),
      target_completion_date: project.target_completion_date,
    },
    phases,
    milestones,
    pills,
    summary: {
      total: milestones.length,
      completed,
      overdue,
      inProgress,
      notStarted,
      boqMilestones: milestones.filter((m) => m.source === "boq").length,
      manualMilestones: milestones.filter((m) => m.source === "manual").length,
    },
    currentUserId: user.id,
    can: {
      manage: isOwner,
      editDates: isOwner || isEngineer,
      updateManualProgress: isOwner || isEngineer,
      markComplete: isOwner || isEngineer,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Create manual milestone — Owner only                              */
/* ------------------------------------------------------------------ */

export interface ManualMilestoneInput {
  phase_id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  target_date: string | null;
  end_date: string | null;
  weight: number;
}

export async function createManualMilestone(
  projectId: string,
  input: ManualMilestoneInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only project owners can create milestones.",
      };
    }

    if (!input.phase_id || !input.name.trim()) {
      return { success: false, error: "Phase and name are required." };
    }

    const { error: insertError } = await supabase
      .from("milestones")
      .insert({
        project_id: projectId,
        phase_id: input.phase_id,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        start_date: input.start_date || null,
        target_date: input.target_date || null,
        end_date: input.end_date || null,
        weight: Math.max(0, Number(input.weight) || 0),
        sequence: 0,
      });

    if (insertError) {
      console.error("Error creating milestone:", insertError);
      return { success: false, error: insertError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create milestone.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Inline date edits — Owner or site engineer                        */
/* ------------------------------------------------------------------ */

export async function updateMilestoneDates(
  projectId: string,
  milestoneId: string,
  dates: {
    start_date: string | null;
    target_date: string | null;
    end_date: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner, isEngineer } = await getAuthContext(projectId);

    if (!isOwner && !isEngineer) {
      return {
        success: false,
        error: "Only project owners and engineers can edit milestone dates.",
      };
    }

    const { error } = await supabase
      .from("milestones")
      .update({
        start_date: dates.start_date || null,
        target_date: dates.target_date || null,
        end_date: dates.end_date || null,
      })
      .eq("id", milestoneId)
      .eq("project_id", projectId);

    if (error) {
      console.error("Error updating milestone dates:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update milestone dates.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Manual milestone progress — Owner or site engineer                 */
/* ------------------------------------------------------------------ */

export async function updateManualMilestoneProgress(
  projectId: string,
  milestoneId: string,
  progress: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner, isEngineer } = await getAuthContext(projectId);

    if (!isOwner && !isEngineer) {
      return {
        success: false,
        error: "Only project owners and engineers can update milestone progress.",
      };
    }

    if (
      typeof progress !== "number" ||
      Number.isNaN(progress) ||
      progress < 0 ||
      progress > 100
    ) {
      return { success: false, error: "Progress must be between 0 and 100." };
    }

    /* Manual milestones only — BOQ-linked progress is owned by the sync trigger. */
    const { data: milestone, error: fetchError } = await supabase
      .from("milestones")
      .select("boq_item_id, completion_date")
      .eq("id", milestoneId)
      .eq("project_id", projectId)
      .maybeSingle();

    if (fetchError || !milestone) {
      return { success: false, error: "Milestone not found." };
    }
    if (milestone.boq_item_id) {
      return {
        success: false,
        error: "BOQ-linked milestones are measured from measurement logs.",
      };
    }

    const newStatus =
      progress >= 100
        ? "completed"
        : progress > 0
          ? "in_progress"
          : "not_started";
    /* Mirror the BOQ trigger: completion_date sticks once reached, resets
       when progress drops back below 100. */
const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
    const completionDate =
      progress >= 100 ? (milestone.completion_date ?? today) : null;

    const { error } = await supabase
      .from("milestones")
      .update({
        progress,
        status: newStatus,
        completion_date: completionDate,
      })
      .eq("id", milestoneId)
      .eq("project_id", projectId);

    if (error) {
      console.error("Error updating milestone progress:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update milestone progress.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Mark an over-run BOQ milestone complete — Owner or site engineer   */
/* ------------------------------------------------------------------ */

export async function completeBoqMilestone(
  projectId: string,
  milestoneId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner, isEngineer } = await getAuthContext(projectId);

    if (!isOwner && !isEngineer) {
      return {
        success: false,
        error: "Only project owners and engineers can complete milestones.",
      };
    }

    const { data: milestone, error: fetchError } = await supabase
      .from("milestones")
      .select("boq_item_id, progress")
      .eq("id", milestoneId)
      .eq("project_id", projectId)
      .maybeSingle();

    if (fetchError || !milestone) {
      return { success: false, error: "Milestone not found." };
    }
    if (!milestone.boq_item_id) {
      return {
        success: false,
        error: "Only BOQ-linked milestones are marked complete this way.",
      };
    }
    if (Number(milestone.progress ?? 0) < 100) {
      return {
        success: false,
        error: "Progress has not reached the agreed quantity (100%) yet.",
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const { error } = await supabase
      .from("milestones")
      .update({ status: "completed", completion_date: today })
      .eq("id", milestoneId)
      .eq("project_id", projectId);

    if (error) {
      console.error("Error completing milestone:", error);
      return { success: false, error: error.message };
    }

    /* A later measurement log re-syncs status via the DB trigger, so an
       overtime log after completion correctly re-opens the milestone. */
    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to complete milestone.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Reopen a completed milestone — owner or site engineer. Undo for     */
/*  human error: reverts status to in_progress and clears the           */
/*  completion date. Progress/logs are untouched (a BOQ milestone stays */
/*  at its measured value and the Complete button reappears above 100%).*/
/* ------------------------------------------------------------------ */

export async function reopenMilestone(
  projectId: string,
  milestoneId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner, isEngineer } = await getAuthContext(projectId);

    if (!isOwner && !isEngineer) {
      return {
        success: false,
        error: "Only project owners and engineers can reopen milestones.",
      };
    }

    const { data: milestone, error: fetchError } = await supabase
      .from("milestones")
      .select("id")
      .eq("id", milestoneId)
      .eq("project_id", projectId)
      .maybeSingle();

    if (fetchError || !milestone) {
      return { success: false, error: "Milestone not found." };
    }

    const { error } = await supabase
      .from("milestones")
      .update({ status: "in_progress", completion_date: null })
      .eq("id", milestoneId)
      .eq("project_id", projectId);

    if (error) {
      console.error("Error reopening milestone:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to reopen milestone.";
    return { success: false, error: message };
  }
}