-- ============================================
-- Cleanup of legacy/leftover schema objects found during the Owner Dashboard audit
-- Run in Supabase Dashboard > SQL Editor (project vkophlvkokbnsvrrkbuz)
--
-- 1. Drops the wide-open "Allow authenticated deletes" policy on documents
--    (legacy one-off; can only WHEN-scope DELETE by project membership or ownership).
-- 2. Drops the duplicate milestone progress triggers + recalc_project_progress().
--    Our verified path (milestones_recalc_project_progress -> trg_recalc_project_progress_from_milestones
--    -> calculate_project_progress) is enforced by projects_enforce_computed_progress.
-- 3. Aligns audit_media_visibility_change() with its sibling audit trigger functions
--    (SECURITY DEFINER + search_path like audit_issue_visibility_change / audit_site_update_change).
-- ============================================

-- 1) Wide-open documents DELETE policy (was USING(true))
drop policy if exists "Allow authenticated deletes" on public.documents;

-- 2) Duplicate progress recalculation system
drop trigger if exists trg_recalc_progress_del on public.milestones;
drop trigger if exists trg_recalc_progress_ins on public.milestones;
drop trigger if exists trg_recalc_progress_upd on public.milestones;
drop function if exists public.recalc_project_progress();

-- 3) Audit trigger: SECURITY DEFINER for consistency with the other two
create or replace function public.audit_media_visibility_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.hidden_from_client is distinct from new.hidden_from_client then
    insert into public.audit_logs (
      organization_id, project_id, actor_type, actor_user_id,
      entity_type, entity_id, action, before_data, after_data
    )
    select p.organization_id, new.project_id, 'user', auth.uid(),
           'media', new.id, 'visibility_changed', to_jsonb(old), to_jsonb(new)
    from public.projects p where p.id = new.project_id;
  end if;
  return new;
end;
$$;