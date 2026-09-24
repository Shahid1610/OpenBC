"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowLeft,
  IconPlus,
  IconTarget,
  IconCircleCheck,
  IconLoader2,
  IconAlertTriangle,
  IconCalendarEvent,
  IconCalendarClock,
  IconHistory,
  IconCheck,
  IconPencil,
  IconTrash,
  IconX,
  IconCircleOff,
} from "@tabler/icons-react";
import type {
  MilestoneRow,
  MilestoneLog,
  PhasesMilestonesData,
} from "./types";
import {
  updateMilestoneDates,
  updateManualMilestoneProgress,
  completeBoqMilestone,
  reopenMilestone,
} from "./actions";
import { updateMeasurementLog, deleteMeasurementLog } from "../boq/actions";
import { ManualMilestoneDialog } from "./manual-milestone-dialog";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function fmtQty(v: number): string {
  return Number.isInteger(v) ? v.toString() : `${Math.round(v * 100) / 100}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/*  Labour overtime — daily + weekly caps, workweeks standalone         */
/*    Daily OT  : extra hours on a single shift (beyond 8h)             */
/*    Weekly OT : total hours once the workweek passes 40h              */
/*    No monthly reset: each Mon–Sun workweek is judged on its own      */
/*    hours — totals are never averaged across a pay period.            */
/* ------------------------------------------------------------------ */

const OT_DAILY_CAP_H = 8;
const OT_WEEKLY_CAP_H = 40;
const OT_DAY_HOURS = 8;
const OT_WEEK_HOURS = 40;
const OT_MONTH_HOURS = 160;

function labourLogToHours(quantity: number, unit: string | null): number {
  const u = (unit ?? "").toLowerCase();
  if (u.startsWith("month")) return quantity * OT_MONTH_HOURS;
  if (u.startsWith("week")) return quantity * OT_WEEK_HOURS;
  if (u.startsWith("day")) return quantity * OT_DAY_HOURS;
  return quantity;
}

function addDaysIso(dayIso: string, n: number): string {
  const d = new Date(`${dayIso}T00:00:00`);
  d.setDate(d.getDate() + n);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Monday of the Mon–Sun workweek containing this date. */
function mondayOfWeek(dayIso: string): string {
  const d = new Date(`${dayIso}T00:00:00`);
  const dow = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDaysIso(dayIso, -dow);
}

type OvertimeDayRow = { day: string; hours: number };
type OvertimeWeekRow = {
  monday: string;
  days: OvertimeDayRow[];
  totalHours: number;
  weeklyOT: number;
};

function computeLabourOvertime(
  logs: MilestoneLog[],
  unit: string | null
): OvertimeWeekRow[] {
  const dayHours = new Map<string, number>();
  for (const l of logs) {
    const day = l.logged_at.slice(0, 10);
    dayHours.set(
      day,
      (dayHours.get(day) ?? 0) + labourLogToHours(l.quantity_measured, unit)
    );
  }

  const weeks = new Map<string, OvertimeWeekRow>();
  for (const [day, hours] of dayHours) {
    const monday = mondayOfWeek(day);
    let week = weeks.get(monday);
    if (!week) {
      week = { monday, days: [], totalHours: 0, weeklyOT: 0 };
      weeks.set(monday, week);
    }
    week.days.push({ day, hours });
    week.totalHours += hours;
  }

  for (const week of weeks.values()) {
    week.days.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    week.totalHours = Math.round(week.totalHours * 10) / 10;
    week.weeklyOT = Math.max(
      0,
      Math.round((week.totalHours - OT_WEEKLY_CAP_H) * 10) / 10
    );
  }

  return [...weeks.values()].sort((a, b) =>
    a.monday < b.monday ? 1 : a.monday > b.monday ? -1 : 0
  );
}

function todayIso(): string {
  /* Local calendar date (not UTC) so day counts / badges match the user's clock. */
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Cycle a fixed palette by a phase's sequence so every phase keeps a stable color. */
function phaseColor(sequence: number): string {
  const palette = [
    "#3b82f6",
    "#8b5cf6",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#06b6d4",
    "#ec4899",
    "#84cc16",
    "#f97316",
    "#6366f1",
  ];
  return palette[((sequence % palette.length) + palette.length) % palette.length];
}

/* ------------------------------------------------------------------ */
/*  Sort                                                               */
/* ------------------------------------------------------------------ */

type SortKey = "phase" | "progress" | "overdue" | "longest";

function sortMilestones(list: MilestoneRow[], sort: SortKey): MilestoneRow[] {
  const sorted = [...list];
  const today = todayIso();
  switch (sort) {
    case "phase":
      return sorted.sort(
        (a, b) =>
          a.phaseSequence - b.phaseSequence ||
          a.sequence - b.sequence ||
          a.name.localeCompare(b.name)
      );
    case "progress":
      return sorted.sort((a, b) => a.progress - b.progress);
    case "overdue":
      return sorted.sort((a, b) => {
        const ao = a.status !== "completed" && a.target_date !== null && a.target_date < today ? 0 : 1;
        const bo = b.status !== "completed" && b.target_date !== null && b.target_date < today ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return (a.target_date ?? "9999-12-31").localeCompare(b.target_date ?? "9999-12-31");
      });
    case "longest": {
      const span = (m: MilestoneRow) =>
        m.end_date && m.start_date ? daysBetween(m.start_date, m.end_date) : -1;
      return sorted.sort((a, b) => span(b) - span(a));
    }
  }
}

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "phase", label: "Sort · Phase" },
  { key: "progress", label: "Sort · Progress" },
  { key: "overdue", label: "Sort · Overdue first" },
  { key: "longest", label: "Sort · Longest first" },
];

/* ------------------------------------------------------------------ */
/*  SCHEDULE & PROGRESS cell                                           */
/* ------------------------------------------------------------------ */

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

interface ScheduleVerdict {
  health:
    | "complete"
    | "scheduled"
    | "not-started"
    | "on-track"
    | "at-risk"
    | "behind"
    | "past-target"
    | "overdue"
    | "over";
  badge: string;
  barClass: string;
  textClass: string;
  variance: number | null;
  forecast: {
    date: string;
    lateDays: number | null;
    aheadDays: number | null;
    textClass: string;
  } | null;
}

/**
 * Health + forecast for a milestone.
 *
 * Expected-today = how far along the start→target window we should be by
 * linear pace; variance = progress − expected.  Bands at 0 / −20:
 *   variance ≥ 0       → On track
 *   −20 ≤ variance < 0 → At risk
 *   variance < −20     → Behind
 * Overdue (past target, not done) always wins over the bands.
 *
 * Forecast = linear rate (progress ÷ days since start) projected to 100%.
 */
function analyzeSchedule(m: MilestoneRow): ScheduleVerdict {
  const today = todayIso();
  const rawProgress = Number(m.progress) || 0;
  const progress = Math.min(Math.max(rawProgress, 0), 100);
  const start = m.start_date;
  const target = m.target_date;
  const r1 = (n: number) => Math.round(n * 10) / 10;

  const emerald = {
    barClass: "bg-emerald-500",
    textClass: "text-emerald-600 dark:text-emerald-400",
  };
  const amber = {
    barClass: "bg-amber-500",
    textClass: "text-amber-600 dark:text-amber-400",
  };
  const red = {
    barClass: "bg-red-500",
    textClass: "text-red-600 dark:text-red-400",
  };
  const blue = {
    barClass: "bg-blue-500",
    textClass: "text-muted-foreground",
  };

  /* Forecast — independent of health; only needs a start + some progress. */
  let forecast: ScheduleVerdict["forecast"] = null;
  if (start && progress > 0) {
    const elapsed = daysBetween(start, today);
    if (elapsed > 0) {
      const ratePctPerDay = progress / elapsed;
      const daysLeft = (100 - progress) / ratePctPerDay;
      const date = addDays(today, Math.ceil(daysLeft));
      let lateDays: number | null = null;
      let aheadDays: number | null = null;
      let fgClass = "text-muted-foreground";
      if (target) {
        const gap = daysBetween(date, target);
        if (gap > 0) {
          lateDays = gap;
          fgClass = "text-red-600 dark:text-red-400";
        } else {
          aheadDays = gap < 0 ? -gap : 0;
          fgClass = "text-emerald-600 dark:text-emerald-400";
        }
      }
      forecast = { date, lateDays, aheadDays, textClass: fgClass };
    }
  }

  /* Completed first — nothing to forecast for a done milestone.  Completion
     is now decided by an explicit status (exact threshold in the DB trigger,
     or the owner marking an over-run milestone complete), never by progress
     merely reaching 100. */
  if (m.status === "completed") {
    return { health: "complete", badge: "Completed", variance: null, forecast: null, ...emerald };
  }

  /* Over-run — measured past the agreed threshold: work is still going. */
  if (rawProgress > 100) {
    return {
      health: "over",
      badge: `Over agreed · ${Math.round(rawProgress)}%`,
      variance: null,
      forecast: null,
      ...red,
    };
  }

  /* No schedule anchors → no claim, just a plain % readout. */
  if (!start || !target || start === target) {
    return { health: "not-started", badge: `${Math.round(progress)}% complete`, variance: null, forecast, ...blue };
  }

  /* Not begun yet. */
  if (today < start) {
    return { health: "scheduled", badge: `Scheduled · starts ${formatDate(start)}`, variance: null, forecast, ...blue };
  }

  const elapsed = daysBetween(start, today);
  const expected = Math.min(Math.max((elapsed / daysBetween(start, target)) * 100, 0), 100);
  const variance = progress - expected;

  /* Missed the committed target.  Split by the firm deadline:
     past-target = target passed, End deadline still open;
     overdue     = the End deadline itself has passed. */
  if (target < today) {
    const end = m.end_date;
    const doneTail = progress <= 0 ? " · not started" : "";
    if (end && end < today) {
      return {
        health: "overdue",
        badge: `Overdue · ${daysBetween(end, today)}d past end${doneTail}`,
        variance,
        forecast,
        ...red,
      };
    }
    if (end) {
      return {
        health: "past-target",
        badge: `Past target · ${daysBetween(today, end)}d to end${doneTail}`,
        variance,
        forecast,
        ...amber,
      };
    }
    return {
      health: "past-target",
      badge: `Past target · ${daysBetween(target, today)}d over${doneTail}`,
      variance,
      forecast,
      ...amber,
    };
  }

  if (progress === 0) {
    const behind = variance < -20;
    return {
      health: behind ? "behind" : "at-risk",
      badge: behind ? "Behind · not started" : "At risk · not started",
      variance,
      forecast,
      ...(behind ? red : amber),
    };
  }

  if (variance >= 0) {
    const badge = variance >= 2 ? `On track · +${r1(variance)}%` : "On track";
    return { health: "on-track", badge, variance, forecast, ...emerald };
  }
  if (variance < -20) {
    return { health: "behind", badge: `Behind · ${r1(Math.abs(variance))}% short`, variance, forecast, ...red };
  }
  return { health: "at-risk", badge: `At risk · ${r1(Math.abs(variance))}% short`, variance, forecast, ...amber };
}

function ScheduleProgress({ m }: { m: MilestoneRow }) {
  const verdict = analyzeSchedule(m);
  const start = m.start_date ?? m.target_date ?? m.end_date;
  const end = m.end_date ?? m.target_date ?? m.start_date;
  const today = todayIso();

  let tickPct: number | null = null;
  if (start && m.target_date && end && end !== start) {
    const raw =
      (daysBetween(start, m.target_date) / daysBetween(start, end)) * 100;
    tickPct = Math.min(Math.max(raw, 0), 100);
  }

  /* Completed timing — finish vs committed Target.  "Finish" = the End
     picker (the day the user drives when work is done), falling back to the
     recorded completion date.  Recomputes live as dates change. */
  let timingLine: { text: string; cls: string } | null = null;
  if (verdict.health === "complete" && m.target_date) {
    const finish = m.end_date ?? m.completion_date;
    if (finish) {
      const gap = daysBetween(m.target_date, finish);
      if (gap > 0) {
        timingLine = {
          text: `Completed ${gap}d late`,
          cls: "text-red-600 dark:text-red-400",
        };
      } else {
        timingLine = {
          text: gap < 0 ? `Completed ${Math.abs(gap)}d early` : "On time",
          cls: "text-emerald-600 dark:text-emerald-400",
        };
      }
    }
  }

  /* Days-to-go countdown for in-progress rows that have no forecast line. */
  let countdownLine: { text: string; cls: string } | null = null;
  if (
    verdict.health !== "complete" &&
    verdict.health !== "over" &&
    !verdict.forecast &&
    m.target_date &&
    m.target_date >= today
  ) {
    countdownLine = {
      text: `${daysBetween(today, m.target_date)}d to target`,
      cls: "text-muted-foreground",
    };
  }

  const daysLine = timingLine ?? countdownLine;

  return (
    <div className="min-w-[160px]">
      <div className="relative h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800">
        <div
          className={`h-full rounded-full ${verdict.barClass}`}
          style={{ width: `${Math.min(Math.max(m.progress, 0), 100)}%` }}
        />
        {tickPct !== null && (
          <div
            className="absolute top-[-3px] h-3 w-0.5 bg-slate-400 dark:bg-zinc-500"
            style={{ left: `${tickPct}%` }}
            title={`Target ${formatDate(m.target_date)}`}
          />
        )}
      </div>
      <p className={`mt-1 text-[11px] font-medium ${verdict.textClass}`}>
        {verdict.badge}
      </p>
      {m.source === "manual" && (
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Assessed · {Math.round(m.progress)} of 100
        </p>
      )}
      {daysLine && (
        <p className={`mt-0.5 text-[11px] ${daysLine.cls}`}>{daysLine.text}</p>
      )}
      {verdict.forecast && (
        <p className={`mt-0.5 text-[11px] ${verdict.forecast.textClass}`}>
          ≈ {formatDate(verdict.forecast.date)}
          {verdict.forecast.lateDays !== null && verdict.forecast.lateDays > 0
            ? ` · ${verdict.forecast.lateDays}d late`
            : ""}
          {verdict.forecast.aheadDays !== null && verdict.forecast.aheadDays > 0
            ? ` · ${verdict.forecast.aheadDays}d ahead`
            : ""}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface Props {
  projectId: string;
  projectName: string;
  data: PhasesMilestonesData;
}

export function PhasesMilestonesDashboard({
  projectId,
  projectName,
  data,
}: Props) {
  const router = useRouter();
  const { phases, milestones, pills, summary, can, currentUserId } = data;

  const [activePhase, setActivePhase] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("phase");
  const [expandedHistory, setExpandedHistory] = useState<Set<string>>(
    new Set()
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  /* Phase tabs: only phases that actually have milestones. */
  const countsByPhase = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of milestones) {
      map.set(m.phase_id, (map.get(m.phase_id) ?? 0) + 1);
    }
    return map;
  }, [milestones]);

  const tabs = useMemo(() => {
    const withMilestones = phases.filter((p) => (countsByPhase.get(p.id) ?? 0) > 0);
    return [
      { id: null as string | null, name: "All" },
      ...withMilestones.map((p) => ({ id: p.id, name: p.name })),
    ];
  }, [phases, countsByPhase]);

  const visible = useMemo(() => {
    const list =
      activePhase === null
        ? milestones
        : milestones.filter((m) => m.phase_id === activePhase);
    return sortMilestones(list, sort);
  }, [milestones, activePhase, sort]);

  /* The All view also shows an empty row per phase with no milestones. */
  const phasesWithMilestones = new Set(milestones.map((m) => m.phase_id));
  const emptyPhases =
    activePhase === null
      ? phases.filter((p) => !phasesWithMilestones.has(p.id))
      : [];

  const projectProgress = Math.min(
    Math.max(data.project.progress_percentage ?? 0, 0),
    100
  );

  const today = todayIso();
  const targetDate = data.project.target_completion_date ?? null;
  const daysToCompletion = targetDate
    ? daysBetween(today, targetDate)
    : null;

  const sortedPhases = useMemo(
    () => [...phases].sort((a, b) => a.sequence - b.sequence),
    [phases]
  );

  function toggleHistory(id: string) {
    setExpandedHistory((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleDatesChange(
    milestoneId: string,
    patch: { start_date?: string | null; target_date?: string | null; end_date?: string | null }
  ) {
    const result = await updateMilestoneDates(projectId, milestoneId, {
      start_date: patch.start_date ?? null,
      target_date: patch.target_date ?? null,
      end_date: patch.end_date ?? null,
    });
    if (!result.success) {
      console.error("Failed to update milestone dates:", result.error);
    }
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1800px] px-6 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a
              href={`/dashboard/owner/projects/${projectId}/overview`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              <IconArrowLeft className="h-4 w-4" />
            </a>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {projectName}
              </p>
              <h1 className="text-xl font-bold">Phases &amp; Milestones</h1>
            </div>
          </div>
          {can.manage && (
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              <IconPlus className="h-4 w-4" />
              New Milestone
            </button>
          )}
        </div>

        {/* Info banner — pills from the live BOQ category → phase mapping */}
        {pills.length > 0 && (
          <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900/40 dark:bg-blue-950/30">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-blue-700 dark:text-blue-400">
              BOQ sections → milestones
            </p>
            <div className="flex flex-wrap gap-2">
              {pills.map((p) => (
                <span
                  key={p.category}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm dark:bg-zinc-900 dark:text-zinc-200"
                >
                  {p.category}
                  <span className="text-slate-400 dark:text-zinc-500">→</span>
                  <span className="text-blue-600 dark:text-blue-400">
                    {p.phaseName}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Summary cards */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <SummaryCard
            icon={<IconTarget className="h-5 w-5" />}
            label="Overall progress"
            sub="computed from milestones"
          >
            <p className="text-2xl font-bold">{Math.round(projectProgress)}%</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-blue-500"
                style={{ width: `${projectProgress}%` }}
              />
            </div>
          </SummaryCard>
          <SummaryCard
            icon={<IconCircleCheck className="h-5 w-5" />}
            label="Completed"
            sub={`${summary.completed} of ${summary.total} milestones`}
          >
            <p className="text-2xl font-bold">{summary.completed}</p>
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {summary.total === 0
                ? "0%"
                : `${Math.round((summary.completed / summary.total) * 100)}%`}
            </p>
          </SummaryCard>
          <SummaryCard
            icon={<IconLoader2 className="h-5 w-5" />}
            label="In progress"
            sub={`${summary.notStarted} not started`}
          >
            <p className="text-2xl font-bold">{summary.inProgress}</p>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {summary.boqMilestones} from BOQ · {summary.manualMilestones} manual
            </p>
          </SummaryCard>
          <SummaryCard
            icon={<IconAlertTriangle className="h-5 w-5" />}
            label="Overdue"
            sub="past target date"
            alert={summary.overdue > 0}
          >
            <p className="text-2xl font-bold">{summary.overdue}</p>
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              not completed
            </p>
          </SummaryCard>
          <SummaryCard
            icon={<IconCalendarClock className="h-5 w-5" />}
            label="Time to completion"
            sub={
              targetDate
                ? daysToCompletion !== null && daysToCompletion >= 0
                  ? `by ${formatDate(targetDate)}`
                  : "target date passed"
                : "no target date set"
            }
            alert={daysToCompletion !== null && daysToCompletion < 0}
          >
            {daysToCompletion === null ? (
              <p className="text-2xl font-bold">—</p>
            ) : daysToCompletion >= 0 ? (
              <>
                <p className="text-2xl font-bold">{daysToCompletion}</p>
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  days remaining
                </p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold">{Math.abs(daysToCompletion)}</p>
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  days past due
                </p>
              </>
            )}
          </SummaryCard>
        </div>

        {/* Controls: phase tabs + sort */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const count =
                tab.id === null
                  ? milestones.length
                  : countsByPhase.get(tab.id) ?? 0;
              const active = activePhase === tab.id;
              return (
                <button
                  key={tab.id ?? "all"}
                  type="button"
                  onClick={() => setActivePhase(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-blue-600 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  {tab.name}
                  <span
                    className={`rounded-full px-1.5 text-[11px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Sort
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Milestones table */}
        {milestones.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <IconCalendarEvent className="mx-auto mb-3 h-8 w-8 text-slate-300 dark:text-zinc-600" />
            <h3 className="font-semibold">No milestones yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Map a BOQ section to a phase (BOQ module) and its work items
              become milestones automatically — or add a manual milestone below.
            </p>
            {can.manage && (
              <button
                type="button"
                onClick={() => setDialogOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                <IconPlus className="h-4 w-4" />
                New Milestone
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <table className="w-full min-w-[1120px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                  <th className="px-5 py-3 font-medium">Milestone</th>
                  <th className="px-3 py-3 font-medium">Start · Target · End</th>
                  <th className="px-3 py-3 font-medium">Schedule &amp; Progress</th>
                  <th className="px-3 py-3 font-medium">Last work</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Log work
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((m) => (
                  <MilestoneRowBody
                    key={m.id}
                    m={m}
                    projectId={projectId}
                    canEditDates={can.editDates}
                    canUpdateProgress={can.updateManualProgress}
                    canManage={can.manage}
                    currentUserId={currentUserId}
                    expanded={expandedHistory.has(m.id)}
                    onToggleHistory={() => toggleHistory(m.id)}
                    onDatesChange={handleDatesChange}
                  />
                ))}
                {emptyPhases.map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 dark:border-zinc-800/60">
                    <td colSpan={5} className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-10 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: phaseColor(p.sequence) }}
                        />
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            No milestones yet
                          </p>
                        </div>
                        {can.manage && (
                          <button
                            type="button"
                            onClick={() => setDialogOpen(true)}
                            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <IconPlus className="h-3 w-3" />
                            Add milestone
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {can.manage && phases.length > 0 && (
          <ManualMilestoneDialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            projectId={projectId}
            phases={sortedPhases}
          />
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  sub,
  alert,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  alert?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border bg-white p-4 dark:bg-zinc-900 ${
        alert ? "border-red-200 dark:border-red-900/40" : "border-slate-200 dark:border-zinc-800"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
            alert
              ? "bg-red-50 text-red-500 dark:bg-red-950/40 dark:text-red-400"
              : "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
          }`}
        >
          {icon}
        </span>
      </div>
      {children}
      {sub && (
        <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Milestone row + inline history                                     */
/* ------------------------------------------------------------------ */

function MilestoneRowBody({
  m,
  projectId,
  canEditDates,
  canUpdateProgress,
  canManage,
  currentUserId,
  expanded,
  onToggleHistory,
  onDatesChange,
}: {
  m: MilestoneRow;
  projectId: string;
  canEditDates: boolean;
  canUpdateProgress: boolean;
  canManage: boolean;
  currentUserId: string;
  expanded: boolean;
  onToggleHistory: () => void;
  onDatesChange: (
    id: string,
    patch: {
      start_date?: string | null;
      target_date?: string | null;
      end_date?: string | null;
    }
  ) => void;
}) {
  /* Row-local dates so the Schedule & Progress numbers recompute the instant
     a picker changes — no waiting on the server round-trip. */
  const [dates, setDates] = useState<{
    start_date: string | null;
    target_date: string | null;
    end_date: string | null;
  }>({
    start_date: m.start_date ?? null,
    target_date: m.target_date ?? null,
    end_date: m.end_date ?? null,
  });
  const datesRef = useRef(dates);
  useEffect(() => {
    datesRef.current = dates;
  });
  const committedRef = useRef(dates);
  const commitTimer = useRef<number | null>(null);

  const effectiveM = useMemo(() => ({ ...m, ...dates }), [m, dates]);

  /* After a server refresh brings newer dates back, adopt them — but never
     stomp an edit whose debounced commit hasn't flushed its {datesRef} yet. */
  useEffect(() => {
    if (
      committedRef.current.start_date === dates.start_date &&
      committedRef.current.target_date === dates.target_date &&
      committedRef.current.end_date === dates.end_date
    ) {
      setDates({
        start_date: m.start_date ?? null,
        target_date: m.target_date ?? null,
        end_date: m.end_date ?? null,
      });
    }
  }, [
    m.start_date,
    m.target_date,
    m.end_date,
    dates.start_date,
    dates.target_date,
    dates.end_date,
  ]);

  function commitDates(triple: typeof dates) {
    committedRef.current = triple;
    onDatesChange(m.id, {
      start_date: triple.start_date,
      target_date: triple.target_date,
      end_date: triple.end_date,
    });
  }

  function handleDateChange(key: keyof typeof dates, value: string | null) {
    const next = { ...dates, [key]: value };
    datesRef.current = next;
    setDates(next);
    if (commitTimer.current) window.clearTimeout(commitTimer.current);
    commitTimer.current = window.setTimeout(() => {
      commitTimer.current = null;
      commitDates(next);
    }, 450);
  }

  function flushDateCommit() {
    if (commitTimer.current) {
      window.clearTimeout(commitTimer.current);
      commitTimer.current = null;
    }
    commitDates(datesRef.current);
  }

  /* BOQ hover preview — viewport-positioned so it never clips at table/edge. */
  const cellRef = useRef<HTMLTableCellElement | null>(null);
  const [tip, setTip] = useState<{ top: number; left: number } | null>(null);

  function showTip() {
    const el = cellRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = 256;
    const estHeight = 148;
    const gap = 8;
    let top = r.bottom + gap;
    if (top + estHeight > window.innerHeight) {
      top = Math.max(gap, r.top - gap - estHeight);
    }
    const left = Math.max(
      gap,
      Math.min(r.left, window.innerWidth - width - gap)
    );
    setTip({ top, left });
  }

  function hideTip() {
    setTip(null);
  }

  /* Mark an over-run BOQ milestone done once the agreed quantity is reached. */
  const router = useRouter();
  const [completing, setCompleting] = useState(false);
  const [reopening, setReopening] = useState(false);

  async function handleMarkComplete() {
    setCompleting(true);
    const result = await completeBoqMilestone(projectId, m.id);
    setCompleting(false);
    if (result.success) {
      router.refresh();
    } else {
      console.error(result.error);
    }
  }

  /* Undo a mistaken completion — back to in_progress, completion date cleared. */
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [reopenError, setReopenError] = useState<string | null>(null);

  async function handleReopen() {
    setReopening(true);
    setReopenError(null);
    const result = await reopenMilestone(projectId, m.id);
    setReopening(false);
    if (result.success) {
      setConfirmReopen(false);
      router.refresh();
    } else {
      setReopenError(result.error ?? "Failed to reopen milestone.");
    }
  }

  const color = phaseColor(m.phaseSequence);
  const verdict = analyzeSchedule(effectiveM);
  /* Past the target (or past end) and not complete → light-red row.
     Over-run rows (measured past agreed) are also flagged red — still open. */
  const isLate =
    verdict.health === "past-target" ||
    verdict.health === "overdue" ||
    verdict.health === "over";
  const lastWork = m.last_work_at
    ? formatDate(m.last_work_at.slice(0, 10))
    : "—";
  const lastLog = m.logs.length > 0 ? m.logs[m.logs.length - 1] : null;

  const historyRows = useMemo(() => {
    return m.logs.slice().reverse().reduce<
      Array<{
        id: string;
        quantity_measured: number;
        note: string | null;
        logged_by: string;
        logged_at: string;
        by: string;
        cumulative: number;
        pct: number | null;
        overAgreed: boolean;
      }>
    >((acc, l) => {
      const cumulative =
        (acc.length > 0 ? acc[acc.length - 1].cumulative : 0) +
        l.quantity_measured;
      const pct =
        m.agreed_quantity !== null && m.agreed_quantity > 0
          ? Math.round((cumulative / m.agreed_quantity) * 1000) / 10
          : null;
      acc.push({
        ...l,
        cumulative,
        pct,
        overAgreed:
          m.agreed_quantity !== null && cumulative > m.agreed_quantity,
      });
      return acc;
    }, []);
  }, [m.logs, m.agreed_quantity]);

  const otWeeks = useMemo(
    () =>
      m.source === "boq" && m.kind === "labour" && m.logs.length > 0
        ? computeLabourOvertime(m.logs, m.unit)
        : [],
    [m.source, m.kind, m.logs, m.unit]
  );

  return (
    <>
      <tr
        className={`border-b last:border-0 ${
          isLate
            ? "border-red-100 bg-red-50/70 dark:border-red-900/40 dark:bg-red-950/25"
            : "border-slate-50 dark:border-zinc-800/60"
        }`}
      >
        {/* Milestone */}
        <td
          ref={cellRef}
          onMouseEnter={m.source === "boq" ? showTip : undefined}
          onMouseLeave={m.source === "boq" ? hideTip : undefined}
          className="px-5 py-3"
        >
          <div className="flex items-start gap-3">
            <span
              className="mt-1 h-9 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <div>
              <div className="flex items-center gap-2">
                {m.code && (
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {m.code}
                  </span>
                )}
                <span className="text-sm font-medium">{m.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    m.source === "boq"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
                  }`}
                >
                  {m.source === "boq" ? "BOQ" : "manual"}
                </span>
              </div>
              {m.description && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {m.description}
                </p>
              )}
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {m.phaseName}
              </span>

              {/* Viewport-pinned hover preview — never clipped by the table. */}
              {tip && m.source === "boq" && (
                <div
                  className="pointer-events-none fixed z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
                  style={{ top: tip.top, left: tip.left }}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span
                      className="h-3 w-1 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-semibold">{m.phaseName}</span>
                  </div>
                  <p className="text-sm">
                    Measured{" "}
                    <span className="font-semibold">
                      {fmtQty(m.measured_quantity)}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold">
                      {m.agreed_quantity !== null
                        ? fmtQty(m.agreed_quantity)
                        : "—"}
                    </span>{" "}
                    {m.unit ?? ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Last work: {lastWork}
                  </p>
                  {lastLog && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Change: +{fmtQty(lastLog.quantity_measured)} {m.unit ?? ""}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </td>

        {/* Start · Target · End */}
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            {canEditDates ? (
              <>
                <InlineDate
                  value={dates.start_date}
                  label="Start"
                  onChange={(v) => handleDateChange("start_date", v)}
                  onBlur={flushDateCommit}
                />
                <InlineDate
                  value={dates.target_date}
                  label="Target"
                  onChange={(v) => handleDateChange("target_date", v)}
                  onBlur={flushDateCommit}
                />
                <InlineDate
                  value={dates.end_date}
                  label="End"
                  onChange={(v) => handleDateChange("end_date", v)}
                  onBlur={flushDateCommit}
                />
              </>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span title={`Start ${formatDate(effectiveM.start_date)}`}>
                  {formatDate(effectiveM.start_date)}
                </span>
                <span className="text-slate-300 dark:text-zinc-600">·</span>
                <span
                  className={
                    effectiveM.status !== "completed" &&
                    effectiveM.target_date !== null &&
                    effectiveM.target_date < todayIso()
                      ? "font-semibold text-red-500"
                      : ""
                  }
                  title={`Target ${formatDate(effectiveM.target_date)}`}
                >
                  {formatDate(effectiveM.target_date)}
                </span>
                <span className="text-slate-300 dark:text-zinc-600">·</span>
                <span title={`End ${formatDate(effectiveM.end_date)}`}>
                  {formatDate(effectiveM.end_date)}
                </span>
              </div>
            )}
          </div>
        </td>

        {/* Schedule & Progress */}
        <td className="px-3 py-3">
          <ScheduleProgress m={effectiveM} />
        </td>

        {/* Last work */}
        <td className="px-3 py-3">
          <p className="text-xs text-muted-foreground">{lastWork}</p>
          {m.source === "boq" && (
            <p className="text-[11px] text-muted-foreground">
              {fmtQty(m.measured_quantity)} {m.unit ?? ""} measured
            </p>
          )}
        </td>

        {/* Log work */}
        <td className="px-5 py-3">
          <div className="flex items-center justify-end gap-1.5">
            {m.source === "boq" &&
              m.status !== "completed" &&
              m.progress >= 100 &&
              canUpdateProgress && (
                <button
                  type="button"
                  onClick={handleMarkComplete}
                  disabled={completing}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  title="Declare this work finished (used after the agreed quantity is reached or over-run)"
                >
                  {completing ? (
                    <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <IconCheck className="h-3.5 w-3.5" />
                  )}
                  Complete
                </button>
              )}
            {m.source === "boq" && m.boq_item_id && (
              <a
                href={`/dashboard/owner/projects/${projectId}/boq?logItem=${m.boq_item_id}`}
                className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-blue-700"
              >
                Measure
              </a>
            )}
            {m.source === "manual" && canUpdateProgress && (
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Assessed progress
                </span>
                <MilestoneProgressControl
                  key={Math.round(m.progress)}
                  milestoneId={m.id}
                  projectId={projectId}
                  progress={m.progress}
                />
              </div>
            )}
            {m.status === "completed" && canUpdateProgress && (
              <button
                type="button"
                onClick={() => setConfirmReopen(true)}
                disabled={reopening}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-600/50 dark:bg-amber-900/20 dark:text-amber-300 dark:hover:bg-amber-900/30"
                title="Mark as not completed (undo a mistaken completion)"
              >
                {reopening ? (
                  <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <IconCircleOff className="h-3.5 w-3.5" />
                )}
                Not completed
              </button>
            )}
            {confirmReopen &&
              createPortal(
                <ReopenConfirmDialog
                  milestoneName={m.name}
                  saving={reopening}
                  error={reopenError}
                  onCancel={() => setConfirmReopen(false)}
                  onConfirm={handleReopen}
                />,
                document.body
              )}
            <button
              type="button"
              onClick={onToggleHistory}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <IconHistory className="h-3.5 w-3.5" />
              History ({m.logs.length})
            </button>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr className="border-b border-slate-100 bg-slate-50/60 dark:border-zinc-800 dark:bg-zinc-900/60">
          <td colSpan={5} className="px-5 py-4">
            {otWeeks.length > 0 && (
              <MilestoneOvertimeBlock weeks={otWeeks} />
            )}
            {m.logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No measurements logged yet.</p>
            ) : (
              <>
                {m.agreed_quantity !== null &&
                  m.measured_quantity > m.agreed_quantity && (
                    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      <span className="text-muted-foreground">
                        Agreed {fmtQty(m.agreed_quantity)} {m.unit ?? ""}
                      </span>
                      <span className="text-muted-foreground">
                        Measured {fmtQty(m.measured_quantity)} {m.unit ?? ""}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        Overtime{" "}
                        <span className="tabular-nums">
                          +{fmtQty(m.measured_quantity - m.agreed_quantity)}{" "}
                          {m.unit ?? ""}
                        </span>
                      </span>
                    </div>
                  )}
                <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left uppercase tracking-wider text-muted-foreground">
                      <th className="py-1.5 pr-3 font-medium">Date</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Qty</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Cumulative</th>
                      <th className="py-1.5 pr-3 text-right font-medium">%</th>
                      <th className="py-1.5 pr-3 font-medium">By</th>
                      <th className="py-1.5 font-medium">Note</th>
                      <th className="py-1.5 pl-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRows.map((l) => (
                      <HistoryLogRow
                        key={l.id}
                        log={{
                          id: l.id,
                          logged_at: l.logged_at,
                          quantity_measured: l.quantity_measured,
                          cumulative: l.cumulative,
                          pct: l.pct,
                          by: l.by,
                          note: l.note,
                        }}
                        overAgreed={l.overAgreed}
                        unit={m.unit}
                        editable={l.logged_by === currentUserId || canManage}
                        projectId={projectId}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function MilestoneOvertimeBlock({
  weeks,
}: {
  weeks: OvertimeWeekRow[];
}) {
  const totalH = weeks.reduce((sum, w) => sum + w.totalHours, 0);
  return (
    <div className="mb-3 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 dark:border-amber-900/40 dark:bg-amber-950/20">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
          Overtime · {OT_DAILY_CAP_H}h/day · {OT_WEEKLY_CAP_H}h/week
        </h4>
        <span className="text-[11px] text-muted-foreground">
          Total logged {fmtQty(totalH)} h · each workweek stands alone (no
          averaging across weeks)
        </span>
      </div>
      <div className="space-y-2">
        {weeks.map((w) => {
          const otDays = w.days.filter((d) => d.hours > OT_DAILY_CAP_H);
          return (
            <div key={w.monday}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-zinc-200">
                  {formatDate(w.monday)} – {formatDate(addDaysIso(w.monday, 6))}
                </span>
                <span className="text-muted-foreground">
                  {fmtQty(w.totalHours)} h total
                </span>
                {w.weeklyOT > 0 ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    Weekly OT +{fmtQty(w.weeklyOT)} h
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    On schedule
                  </span>
                )}
              </div>
              {otDays.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 pl-1">
                  {otDays.map((d) => (
                    <span
                      key={d.day}
                      className="rounded-md border border-amber-200 bg-white px-1.5 py-0.5 text-[11px] text-amber-800 dark:border-amber-900/40 dark:bg-zinc-900 dark:text-amber-300"
                    >
                      {formatDate(d.day)} · {fmtQty(d.hours)} h — daily OT +
                      {fmtQty(d.hours - OT_DAILY_CAP_H)} h
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReopenConfirmDialog({
  milestoneName,
  saving,
  error,
  onCancel,
  onConfirm,
}: {
  milestoneName: string;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Mark as not completed</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-zinc-800"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          Reopen{" "}
          <span className="font-medium text-slate-700 dark:text-zinc-200">
            “{milestoneName}”
          </span>
          ? It moves back to{" "}
          <span className="font-medium text-slate-700 dark:text-zinc-200">
            In progress
          </span>{" "}
          and its completed date is cleared. Progress and measurements are
          left as they are.
        </p>
        {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-amber-700 disabled:opacity-50"
          >
            {saving ? (
              <IconLoader2 className="h-4 w-4 animate-spin" />
            ) : (
              <IconCircleOff className="h-4 w-4" />
            )}
            Not completed
          </button>
        </div>
      </div>
    </div>
  );
}

function HistoryLogRow({
  log,
  overAgreed,
  unit,
  editable,
  projectId,
}: {
  log: {
    id: string;
    logged_at: string;
    quantity_measured: number;
    cumulative: number;
    pct: number | null;
    by: string;
    note: string | null;
  };
  overAgreed?: boolean;
  unit: string | null;
  editable: boolean;
  projectId: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(String(log.quantity_measured));
  const [note, setNote] = useState(log.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    const q = parseFloat(qty);
    if (Number.isNaN(q) || q <= 0) {
      setError("Enter a quantity greater than 0.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await updateMeasurementLog(projectId, log.id, {
      quantity_measured: q,
      note,
    });
    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Failed to update entry.");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!window.confirm("Delete this measurement entry?")) return;
    setSaving(true);
    setError(null);
    const result = await deleteMeasurementLog(projectId, log.id);
    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Failed to delete entry.");
      return;
    }
    router.refresh();
  }

  if (editing) {
    return (
      <tr className="border-b border-slate-100 last:border-0 dark:border-zinc-800/60">
        <td className="py-1.5 pr-3 text-muted-foreground">
          {formatDate(log.logged_at.slice(0, 10))}
        </td>
        <td className="py-1.5 pr-3 text-right tabular-nums">
          <input
            type="number"
            min={0}
            step="any"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-20 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs tabular-nums text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40"
          />{" "}
          {unit ?? ""}
        </td>
        <td className="py-1.5 pr-3 text-right tabular-nums text-muted-foreground">
          {fmtQty(log.cumulative)}
        </td>
        <td className="py-1.5 pr-3 text-right tabular-nums text-muted-foreground">
          {log.pct !== null ? `${log.pct}%` : "—"}
        </td>
        <td className="py-1.5 pr-3">{log.by}</td>
        <td className="py-1.5">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note"
            className="w-full min-w-[7rem] rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40"
          />
        </td>
        <td className="py-1.5 pl-3 text-right">
          {error ? (
            <span className="mr-1 text-[10px] text-red-500">{error}</span>
          ) : null}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="mr-1 inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? (
              <IconLoader2 className="h-3 w-3 animate-spin" />
            ) : (
              <IconCheck className="h-3 w-3" />
            )}
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            disabled={saving}
            className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <IconX className="h-3 w-3" />
            Cancel
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr
      className={`border-b border-slate-100 last:border-0 dark:border-zinc-800/60 ${
        overAgreed
          ? "bg-amber-50/70 dark:bg-amber-950/25"
          : ""
      }`}
    >
      <td className="py-1.5 pr-3 text-muted-foreground">
        {formatDate(log.logged_at.slice(0, 10))}
      </td>
      <td className="py-1.5 pr-3 text-right tabular-nums">
        {fmtQty(log.quantity_measured)} {unit ?? ""}
        {overAgreed && (
          <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            OT
          </span>
        )}
      </td>
      <td className="py-1.5 pr-3 text-right tabular-nums font-medium">
        {fmtQty(log.cumulative)}
      </td>
      <td className="py-1.5 pr-3 text-right tabular-nums">
        {log.pct !== null ? `${log.pct}%` : "—"}
      </td>
      <td className="py-1.5 pr-3">{log.by}</td>
      <td className="py-1.5 text-muted-foreground">{log.note ?? "—"}</td>
      <td className="py-1.5 pl-3 text-right">
        {editable && (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setQty(String(log.quantity_measured));
                setNote(log.note ?? "");
                setError(null);
              }}
              title="Edit this entry"
              className="rounded-md border border-slate-200 p-1 text-slate-500 transition hover:bg-slate-50 hover:text-blue-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <IconPencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              title="Delete this entry"
              className="rounded-md border border-slate-200 p-1 text-slate-500 transition hover:bg-slate-50 hover:text-red-600 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <IconTrash className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

function InlineDate({
  value,
  label,
  onChange,
  onBlur,
}: {
  value: string | null;
  label: string;
  onChange: (v: string | null) => void;
  onBlur?: () => void;
}) {
  return (
    <label className="flex items-center gap-1">
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <input
        type="date"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        onBlur={onBlur}
        className="w-[9rem] rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40"
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/*  Manual milestone progress control — assessed %, not measured       */
/* ------------------------------------------------------------------ */

function MilestoneProgressControl({
  milestoneId,
  projectId,
  progress,
}: {
  milestoneId: string;
  projectId: string;
  progress: number;
}) {
  const router = useRouter();
  const [value, setValue] = useState<string>(String(Math.round(progress)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    const num = parseFloat(value);
    if (Number.isNaN(num) || num < 0 || num > 100) {
      setError("Enter 0–100");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await updateManualMilestoneProgress(
      projectId,
      milestoneId,
      num
    );
    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Failed to update.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={0}
        max={100}
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={saving}
        className="w-[3.5rem] rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-right text-xs tabular-nums text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40 dark:disabled:opacity-50"
        title="Assessed % of work done (0–100)"
      />
      <span className="text-[11px] text-muted-foreground">of 100</span>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
        title="Save % / mark complete"
      >
        {saving ? (
          <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <IconCheck className="h-3.5 w-3.5" />
        )}
        Save
      </button>
      {error && (
        <span className="text-[10px] font-medium text-red-600">{error}</span>
      )}
    </div>
  );
}