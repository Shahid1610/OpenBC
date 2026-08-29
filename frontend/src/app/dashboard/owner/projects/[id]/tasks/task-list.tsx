"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TASK_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  isOverdue,
  type TaskStatus,
} from "./constants";
import { updateTaskStatus, reassignTask } from "./actions";
import { CreateTaskDialog } from "./create-task-dialog";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  phase_id: string | null;
  milestone_id: string | null;
  created_at: string;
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

interface TaskListProps {
  projectId: string;
  initialTasks: TaskItem[];
  phases: PhaseRow[];
  milestones: MilestoneRow[];
  members: MemberRow[];
}

export function TaskList({
  projectId,
  initialTasks,
  phases,
  milestones,
  members,
}: TaskListProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const [filter, setFilter] = useState<string>("all");
  const [isPending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);

  const filteredTasks =
    filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  const statusCounts = TASK_STATUSES.reduce(
    (acc, s) => {
      acc[s] = tasks.filter((t) => t.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  async function handleStatusChange(taskId: string, newStatus: string) {
    const prev = tasks;
    setTasks((t) =>
      t.map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task
      )
    );

    const result = await updateTaskStatus(taskId, projectId, newStatus);
    if (!result.success) {
      setTasks(prev);
    }
  }

  async function handleReassign(taskId: string, assigneeId: string | null) {
    const prev = tasks;
    const assigneeName = assigneeId
      ? members.find((m) => m.user_id === assigneeId)?.profiles?.full_name ??
        "Unknown"
      : null;

    setTasks((t) =>
      t.map((task) =>
        task.id === taskId
          ? { ...task, assignee_id: assigneeId, assignee_name: assigneeName }
          : task
      )
    );

    const result = await reassignTask(taskId, projectId, assigneeId);
    if (!result.success) {
      setTasks(prev);
    }
  }

  function handleTaskCreated(newTask: TaskItem) {
    setTasks((prev) => [newTask, ...prev]);
    setCreateOpen(false);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setFilter("all")}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === "all"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            All ({tasks.length})
          </button>
          {TASK_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === s
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {STATUS_LABELS[s]} ({statusCounts[s] ?? 0})
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          New Task
        </Button>
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No tasks yet. Create one to get started."
              : `No ${STATUS_LABELS[filter as TaskStatus].toLowerCase()} tasks.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map((task) => {
            const overdue = isOverdue(task.due_date, task.status);
            return (
              <div
                key={task.id}
                className={`flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30 ${
                  overdue
                    ? "border-red-200 bg-red-50/50 dark:border-red-900/30 dark:bg-red-950/20"
                    : ""
                }`}
              >
                {/* Priority indicator */}
                <div
                  className={`w-1 shrink-0 self-stretch rounded-full ${
                    task.priority === "urgent"
                      ? "bg-red-500"
                      : task.priority === "high"
                        ? "bg-amber-400"
                        : task.priority === "medium"
                          ? "bg-blue-400"
                          : "bg-zinc-300 dark:bg-zinc-600"
                  }`}
                />

                {/* Main content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-medium truncate ${
                        task.status === "completed"
                          ? "line-through text-muted-foreground"
                          : ""
                      }`}
                    >
                      {task.title}
                    </span>
                    {overdue && (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"
                      >
                        Overdue
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className={PRIORITY_COLORS[task.priority] ?? ""}>
                      {PRIORITY_LABELS[task.priority] ?? task.priority}
                    </span>
                    {task.due_date && (
                      <span>
                        Due{" "}
                        {new Date(task.due_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                    {task.assignee_name && (
                      <span className="truncate">→ {task.assignee_name}</span>
                    )}
                  </div>
                </div>

                {/* Inline controls */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Status dropdown */}
                  <select
                    value={task.status}
                    onChange={(e) =>
                      handleStatusChange(task.id, e.target.value)
                    }
                    disabled={isPending}
                    className="rounded-md border bg-background px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>

                  {/* Assignee dropdown */}
                  <select
                    value={task.assignee_id ?? ""}
                    onChange={(e) =>
                      handleReassign(
                        task.id,
                        e.target.value || null
                      )
                    }
                    disabled={isPending}
                    className="rounded-md border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring max-w-[140px]"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.profiles?.full_name ?? "Unknown"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <CreateTaskDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        phases={phases}
        milestones={milestones}
        members={members}
        onTaskCreated={handleTaskCreated}
      />
    </div>
  );
}
