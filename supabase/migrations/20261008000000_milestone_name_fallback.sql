-- =============================================================================
-- 20261008000000_milestone_name_fallback.sql
-- Module: BOQ -> milestones sync
--
-- boq_items.description is now nullable (20261007000000). The sync function
-- upsert_boq_item_milestone inserted name = v_item.description directly, so a
-- work line created with only a Name stored NULL description and failed with:
--
--   null value in column "name" of relation "milestones" violates not-null constraint
--
-- This migration falls back to the item Name, then a generated label, so a
-- milestone always gets a non-null name. It also adds "name" to the
-- AFTER-trigger column list so editing the Name field re-syncs the milestone
-- label (the form's primary display label is now Name, not Description).
--
-- Idempotent (CREATE OR REPLACE / DROP TRIGGER IF EXISTS). No dependency on
-- later migrations.
-- =============================================================================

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
  values (v_phase_id, v_item.project_id,
          coalesce(nullif(v_item.description, ''), v_item.name, 'Work item #' || v_item.item_number),
          v_item.id, v_item.item_number, coalesce(v_item.agreed_amount, 0))
  on conflict (boq_item_id) do update
    set phase_id   = excluded.phase_id,
        project_id = excluded.project_id,
        name       = excluded.name,
        weight     = excluded.weight,
        sequence   = excluded.sequence;
end;
$$;

drop trigger if exists trg_sync_boq_item_milestone on public.boq_items;

create trigger trg_sync_boq_item_milestone
after insert or update of kind, description, name, agreed_amount, item_number, phase_id, section_id, project_id
on public.boq_items
for each row execute function public.trg_boq_item_milestone_sync();