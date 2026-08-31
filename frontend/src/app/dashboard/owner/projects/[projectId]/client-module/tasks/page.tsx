import { createClient } from "@/lib/supabase/server";
import { TaskList } from "./task-list";

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  assignee_id: string | null;
  phase_id: string | null;
  milestone_id: string | null;
  created_at: string;
  profiles: { full_name: string } | null;
}

interface PhaseRow {
  id: string;
  name: string;
  sequence: number;
}

interface MilestoneRow {
  id: string;
  name: string;
  phase_id: string;
  sequence: number;
}

interface MemberRow {
  user_id: string;
  profiles: { full_name: string; email: string } | null;
}

export default async function TasksPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, title, description, status, priority, due_date, assignee_id, phase_id, milestone_id, created_at, profiles!tasks_created_by_fkey(full_name)")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  const { data: phases } = await supabase
    .from("phases")
    .select("id, name, sequence")
    .eq("project_id", projectId)
    .order("sequence");

  const { data: milestones } = await supabase
    .from("milestones")
    .select("id, name, phase_id, sequence")
    .eq("project_id", projectId)
    .order("sequence");

  const { data: members } = await supabase
    .from("project_members")
    .select("user_id, profiles!project_members_user_id_fkey(full_name, email)")
    .eq("project_id", projectId)
    .eq("status", "active");

  // Resolve assignee names
  const taskList = (tasks ?? []).map((t) => {
    const typed = t as unknown as TaskRow;
    const member = (members ?? []).find(
      (m) => (m as unknown as MemberRow).user_id === typed.assignee_id
    );
    const memberTyped = member as unknown as MemberRow | undefined;
    return {
      ...typed,
      assignee_name: memberTyped?.profiles?.full_name ?? null,
    };
  });

  return (
    <TaskList
      projectId={projectId}
      initialTasks={taskList}
      phases={(phases ?? []) as unknown as PhaseRow[]}
      milestones={(milestones ?? []) as unknown as MilestoneRow[]}
      members={(members ?? []) as unknown as MemberRow[]}
    />
  );
}
