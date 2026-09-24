export type MilestoneSource = "boq" | "manual";
export type MilestoneStatus = "not_started" | "in_progress" | "completed";

export interface ProjectPhase {
  id: string;
  name: string;
  description: string | null;
  sequence: number;
}

export interface MilestoneLog {
  id: string;
  quantity_measured: number;
  note: string | null;
  logged_by: string;
  logged_at: string;
  /** Who logged it (profile full_name if available, else email). */
  by: string;
}

export interface MilestoneRow {
  id: string;
  project_id: string;
  phase_id: string;
  phaseName: string;
  phaseSequence: number;
  name: string;
  description: string | null;
  sequence: number;
  weight: number;
  start_date: string | null;
  target_date: string | null;
  end_date: string | null;
  completion_date: string | null;
  progress: number;
  status: MilestoneStatus;
  source: MilestoneSource;
  boq_item_id: string | null;
  /** "IT{item_number}" for BOQ-linked milestones; null for manual. */
  code: string | null;
  unit: string | null;
  /** BOQ item kind ("labour" | "equipment_hire" | "material" | …) for BOQ-linked milestones. */
  kind: string | null;
  agreed_quantity: number | null;
  measured_quantity: number;
  last_work_at: string | null;
  logs: MilestoneLog[];
}

export interface PhaseMappingPill {
  category: string;
  phaseName: string;
}

export interface MilestoneSummary {
  total: number;
  completed: number;
  overdue: number;
  inProgress: number;
  notStarted: number;
  boqMilestones: number;
  manualMilestones: number;
}

export interface PhasesMilestonesData {
  project: {
    id: string;
    name: string;
    progress_percentage: number | null;
    target_completion_date: string | null;
  };
  phases: ProjectPhase[];
  milestones: MilestoneRow[];
  pills: PhaseMappingPill[];
  summary: MilestoneSummary;
  /** Current viewer's user id — lets them edit their own log entries. */
  currentUserId: string;
  can: {
    /** Owner — full write: phase mapping, create/delete milestones. */
    manage: boolean;
    /** Owner or site engineer — may inline-edit milestone dates. */
    editDates: boolean;
    /** Owner or site engineer — may set % / complete manual milestones. */
    updateManualProgress: boolean;
    /** Owner or site engineer — may mark an over-run BOQ milestone complete. */
    markComplete: boolean;
  };
}