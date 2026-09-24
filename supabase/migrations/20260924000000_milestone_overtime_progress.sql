-- =============================================================================
-- 20260924000000_milestone_overtime_progress.sql
-- Module: Phases & Milestones — overtime-aware progress
--
-- Problem: a BOQ work item logged past its agreed_quantity ("over-run")
-- pinned milestone progress at 100% and auto-completed the milestone even
-- though work was still going.
--
-- New behavior (owner-approved):
--   * progress = measured / agreed x 100, allowed to EXCEED 100 (an item
--     logged at 115% of agreed shows 115%).
--   * Status auto-'completed' ONLY when measured EXACTLY equals agreed
--     (planned scope done). The moment any over-run log pushes measured
--     past agreed, the milestone returns to in_progress with progress > 100%,
--     until the owner clicks "Mark complete" in the UI.
--   * Editing agreed_quantity (the editable threshold) re-syncs progress.
--
-- Project-level fix included: the legacy milestone -> project progress chain
-- (trg_recalc_project_progress_from_milestones -> calculate_project_progress)
-- writes projects.progress_percentage and was wrapped up to the 100 CHECK.
-- calculate_project_progress is replaced so each milestone contributes at
-- most 100% and the result is clamped to 0..100 — over-run items count as
-- "done" for the project total without inflating it past 100%.
--
-- All steps are idempotent: safe to run, and safe to RE-RUN after a
-- previous attempt failed mid-way.
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Let milestones.progress exceed 100 — drop any CHECK capping it.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select conname, oid
      from pg_constraint
     where conrelid = 'public.milestones'::regclass
       and contype = 'c'
  loop
    if pg_get_constraintdef(r.oid) ilike '%progress%' then
      execute format('alter table public.milestones drop constraint if exists %I', r.conname);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Replace calculate_project_progress so the project total stays 0..100.
--    (Keeps any existing trigger on projects/milestones working — only the
--     function body is overridden; security/definer attributes are preserved.)
-- ---------------------------------------------------------------------------

create or replace function public.calculate_project_progress(p_project_id uuid)
returns numeric
language plpgsql
as $$
declare
  v_weighted     numeric;
  v_total_weight numeric;
begin
  select coalesce(sum(least(progress, 100) * weight), 0),
         coalesce(sum(weight), 0)
    into v_weighted, v_total_weight
    from public.milestones
   where project_id = p_project_id;

  if v_total_weight > 0 then
    return least(100, greatest(0, round(v_weighted / v_total_weight, 2)));
  end if;

  /* No weighted milestones — fall back to a plain average. */
  select coalesce(avg(least(progress, 100)), 0)
    into v_weighted
    from public.milestones
   where project_id = p_project_id;

  return least(100, greatest(0, round(v_weighted, 2)));
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Rewrite the log -> milestone sync: no 100% cap; completed only at the
--    exact threshold; overtime keeps the milestone open.
-- ---------------------------------------------------------------------------

create or replace function public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
returns void
language plpgsql
as $$
declare
  v_measured numeric;
  v_agreed   numeric;
  v_progress numeric;
  v_status   milestone_status;
begin
  select agreed_quantity into v_agreed from public.boq_items where id = p_boq_item_id;
  if v_agreed is null then
    return;
  end if;

  select coalesce(sum(quantity_measured), 0) into v_measured
    from public.boq_measurement_logs
   where boq_item_id = p_boq_item_id;

  v_progress := case when v_agreed > 0 then round(v_measured / v_agreed * 100, 2) else 0 end;
  v_status   := case
                  when v_agreed > 0 and v_measured = v_agreed then 'completed'
                  when v_measured > 0 then 'in_progress'
                  else 'not_started' end;

  update public.milestones
     set progress = v_progress,
         status = v_status,
         completion_date = case when v_status = 'completed'
                                 then coalesce(completion_date, current_date)
                                else null end
   where boq_item_id = p_boq_item_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. A boq_items change re-syncs BOTH the milestone row AND its progress, so
--    an edited agreed_quantity threshold recomputes % immediately.
--    agreed_quantity is now explicit in the trigger's UPDATE OF list.
-- ---------------------------------------------------------------------------

create or replace function public.trg_boq_item_milestone_sync()
returns trigger
language plpgsql
as $$
begin
  perform public.upsert_boq_item_milestone(new.id);
  perform public.upsert_milestone_progress_for_item(new.id);
  return new;
end;
$$;

drop trigger if exists trg_sync_boq_item_milestone on public.boq_items;

create trigger trg_sync_boq_item_milestone
after insert or update of kind, description, agreed_amount, agreed_quantity, item_number, phase_id, section_id, project_id
on public.boq_items
for each row execute function public.trg_boq_item_milestone_sync();

-- ---------------------------------------------------------------------------
-- 5. Backfill — re-derive progress/status for every BOQ-linked milestone from
--    its measurement logs right now (covers items already past the threshold).
--    Milestone progress may now exceed 100; calculate_project_progress (§2)
--    keeps projects.progress_percentage within 0..100.
-- ---------------------------------------------------------------------------

do $$
declare v_id uuid;
begin
  for v_id in select id from public.boq_items where kind <> 'material' loop
    perform public.upsert_milestone_progress_for_item(v_id);
  end loop;
end $$;

-- ===========================================================================
-- ROLLBACK (keep on hand — do NOT run unless asked to revert):
--   Restore the 100% cap + auto-complete sync from 20260923000000 SQL:
--     create or replace function public.upsert_milestone_progress_for_item(...)
--     ... v_progress := least(100, round(...)); v_status := case when v_progress
--     >= 100 then 'completed' ... (see 20260923000000_phases_milestones_module.sql)
--   and drop trigger with the agreed_quantity addition, recreating with:
--     after insert or update of kind, description, agreed_amount, item_number,
--     phase_id, section_id, project_id
--   Also restore the original calculate_project_progress body if the project
--   depends on it (its prior definition leaves a message in Supabase SQL log).
-- ===========================================================================