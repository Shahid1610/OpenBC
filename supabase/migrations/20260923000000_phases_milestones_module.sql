-- =============================================================================
-- 20260923000000_phases_milestones_module.sql
-- Module: Phases & Milestones <-> BOQ
--
-- Makes BOQ work items the source of milestones:
--   * boq_sections.phase_id maps a section (category) to a construction phase.
--   * Every non-material boq_item in a mapped section gets a milestone row
--     (weight = agreed_amount, so project progress becomes ₹-cost-weighted).
--   * Progress/status/completion_date flow from boq_measurement_logs reads.
--   * Manual milestones (boq_item_id is null) keep working exactly as today.
--
-- Verified against the live project by the attached build brief. This file
-- implements sections 2.1 - 2.8 of that brief verbatim. Section 2.9 (rollback)
-- is appended below as a comment — do not run it unless asked to revert.
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 2.1 boq_sections: add phase mapping
-- -----------------------------------------------------------------------------

alter table public.boq_sections
  add column phase_id uuid references public.phases(id) on delete set null;

create index idx_boq_sections_phase_id on public.boq_sections(phase_id);

-- -----------------------------------------------------------------------------
-- 2.2 Guard: a section's/item's phase must belong to the same project
-- -----------------------------------------------------------------------------

create or replace function public.validate_phase_project_match()
returns trigger
language plpgsql
as $$
declare
  v_phase_project uuid;
begin
  if new.phase_id is not null then
    select project_id into v_phase_project from public.phases where id = new.phase_id;
    if v_phase_project is distinct from new.project_id then
      raise exception 'phase_id % does not belong to project %', new.phase_id, new.project_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_validate_boq_sections_phase
before insert or update of phase_id, project_id on public.boq_sections
for each row execute function public.validate_phase_project_match();

create trigger trg_validate_boq_items_phase
before insert or update of phase_id, project_id on public.boq_items
for each row execute function public.validate_phase_project_match();

-- -----------------------------------------------------------------------------
-- 2.3 milestones: link to BOQ, add end date, add source tag
-- -----------------------------------------------------------------------------

alter table public.milestones
  add column boq_item_id uuid references public.boq_items(id) on delete cascade,
  add column end_date date,
  add column source text generated always as (
    case when boq_item_id is not null then 'boq' else 'manual' end
  ) stored;

alter table public.milestones
  add constraint milestones_boq_item_id_key unique (boq_item_id);

create index idx_milestones_boq_item_id on public.milestones(boq_item_id);

-- -----------------------------------------------------------------------------
-- 2.4 Resolve a BOQ item's effective phase + upsert its milestone
-- -----------------------------------------------------------------------------

create or replace function public.upsert_boq_item_milestone(p_boq_item_id uuid)
returns void
language plpgsql
as $$
declare
  v_item public.boq_items%rowtype;
  v_phase_id uuid;
begin
  select * into v_item from public.boq_items where id = p_boq_item_id;
  if not found then
    return;
  end if;

  if v_item.kind = 'material' then
    delete from public.milestones where boq_item_id = p_boq_item_id;
    return;
  end if;

  select coalesce(v_item.phase_id, bs.phase_id)
    into v_phase_id
    from public.boq_sections bs
   where bs.id = v_item.section_id;

  if v_phase_id is null then
    delete from public.milestones where boq_item_id = p_boq_item_id;
    return;
  end if;

  insert into public.milestones (phase_id, project_id, name, boq_item_id, sequence, weight)
  values (v_phase_id, v_item.project_id, v_item.description, v_item.id, v_item.item_number, coalesce(v_item.agreed_amount, 0))
  on conflict (boq_item_id) do update
    set phase_id   = excluded.phase_id,
        project_id = excluded.project_id,
        name       = excluded.name,
        weight     = excluded.weight,
        sequence   = excluded.sequence;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2.5 Triggers: boq_items/boq_sections changes keep milestones in sync
-- -----------------------------------------------------------------------------

create or replace function public.trg_boq_item_milestone_sync()
returns trigger
language plpgsql
as $$
begin
  perform public.upsert_boq_item_milestone(new.id);
  return new;
end;
$$;

create trigger trg_sync_boq_item_milestone
after insert or update of kind, description, agreed_amount, item_number, phase_id, section_id, project_id
on public.boq_items
for each row execute function public.trg_boq_item_milestone_sync();

create or replace function public.trg_boq_section_phase_sync()
returns trigger
language plpgsql
as $$
declare
  v_item_id uuid;
begin
  if new.phase_id is distinct from old.phase_id then
    for v_item_id in select id from public.boq_items where section_id = new.id loop
      perform public.upsert_boq_item_milestone(v_item_id);
    end loop;
  end if;
  return new;
end;
$$;

create trigger trg_sync_boq_section_phase
after update of phase_id on public.boq_sections
for each row execute function public.trg_boq_section_phase_sync();

-- -----------------------------------------------------------------------------
-- 2.6 Progress sync from boq_measurement_logs — reads only, never writes there
-- -----------------------------------------------------------------------------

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

  v_progress := case when v_agreed > 0 then least(100, round(v_measured / v_agreed * 100, 2)) else 0 end;
  v_status   := case when v_progress >= 100 then 'completed'
                      when v_progress > 0   then 'in_progress'
                      else 'not_started' end;

  update public.milestones
     set progress = v_progress,
         status = v_status,
         completion_date = case when v_progress >= 100 then coalesce(completion_date, current_date) else null end
   where boq_item_id = p_boq_item_id;
end;
$$;

create or replace function public.trg_boq_measurement_log_sync()
returns trigger
language plpgsql
as $$
declare
  v_item_id uuid;
begin
  v_item_id := coalesce(new.boq_item_id, old.boq_item_id);
  perform public.upsert_milestone_progress_for_item(v_item_id);
  return coalesce(new, old);
end;
$$;

create trigger trg_sync_milestone_progress
after insert or update or delete on public.boq_measurement_logs
for each row execute function public.trg_boq_measurement_log_sync();

-- -----------------------------------------------------------------------------
-- 2.7 One-time backfill (no-op until at least one section has a mapped phase)
-- -----------------------------------------------------------------------------

do $$
declare v_id uuid;
begin
  for v_id in select id from public.boq_items where kind <> 'material' loop
    perform public.upsert_boq_item_milestone(v_id);
  end loop;
end $$;

do $$
declare v_id uuid;
begin
  for v_id in select id from public.boq_items where kind <> 'material' loop
    perform public.upsert_milestone_progress_for_item(v_id);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 2.8 Category -> phase mapping is a DATA step (done in the UI, per project).
-- Not part of this migration. The 2.7 backfill is intentionally safe to run
-- before any mapping exists (it is a no-op then).
-- -----------------------------------------------------------------------------

-- =============================================================================
-- 2.9 ROLLBACK (keep on hand — do NOT run unless explicitly asked to revert)
-- =============================================================================
--
-- drop trigger if exists trg_sync_milestone_progress on public.boq_measurement_logs;
-- drop trigger if exists trg_sync_boq_section_phase on public.boq_sections;
-- drop trigger if exists trg_sync_boq_item_milestone on public.boq_items;
-- drop trigger if exists trg_validate_boq_items_phase on public.boq_items;
-- drop trigger if exists trg_validate_boq_sections_phase on public.boq_sections;
--
-- drop function if exists public.trg_boq_measurement_log_sync();
-- drop function if exists public.upsert_milestone_progress_for_item(uuid);
-- drop function if exists public.trg_boq_section_phase_sync();
-- drop function if exists public.trg_boq_item_milestone_sync();
-- drop function if exists public.upsert_boq_item_milestone(uuid);
-- drop function if exists public.validate_phase_project_match();
--
-- alter table public.milestones
--   drop constraint if exists milestones_boq_item_id_key,
--   drop column if exists source,
--   drop column if exists end_date,
--   drop column if exists boq_item_id;
--
-- alter table public.boq_sections
--   drop column if exists phase_id;
-- =============================================================================