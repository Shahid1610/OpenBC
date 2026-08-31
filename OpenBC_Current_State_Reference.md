# OpenBC — Current State Reference

Pre-V2 audit snapshot. Date: 2026-08-30. Branch: `feature/owner-dashboard` (audit base). Live DB: Supabase project `vkophlvkokbnsvrrkbuz`. This document is reference only; it does not propose fixes (see "Findings" for issue list; voting happens separately).

---

## 1. Architecture at a glance

- **Monorepo.** `frontend/` (Next.js + TypeScript + Tailwind + shadcn/ui) + `supabase/` (migrations, config, seed/aux files). Root-level docs: `README.md`, `frontend/AGENTS.md`, `frontend/CLAUDE.md`.
- **Frontend build:** Next.js App Router. Server components for data pages; client components only where interactive (forms, nav, login, token entry).
- **Auth** = Supabase GoTrue, default cookie session (`@supabase/ssr` server/client helpers split into `lib/supabase/server.ts` + `lib/supabase/client.ts`). No middleware; no email verification; no password-reset UI; no OTP flows.
- **Two login paths:**
  1. **Staff** — `/login` (password sign-in) → role-detection at `app/dashboard/page.tsx` → `{owner|engineer|admin|client}` dashboard. Guard: `dashboard/layout.tsx` redirects to `/login` when no session.
  2. **Client portal** — non-interactive `/portal/[token]/page.tsx`: `getUser` → `signInAnonymously` (if needed) → `redeem_client_token` RPC (SECURITY DEFINER) with the raw link token. Creates/returns a `client_sessions` row (uid, `project_id`, `expires_at` from the token) and swaps to `reauthenticate`-style session that the dashboard consumes. Landing: `/portal/dashboard`.
- **All portal reads/writes go through RLS.** No service-role key in the app.

---

## 2. Supabase schema (public)

Migrations (`supabase/migrations/`):
1. `20260825064515_remote_schema.sql` — original full remote schema.
2. `20260828090000_client_access_tokens.sql` — magic-link token machinery.
3. `20260829090000_cleanup_legacy_schema_objects.sql` — legacy cleanup.
4. `20260829100000_event_driven_notifications.sql` — notification triggers/functions.

**Core tables (all RLS ON):** `profiles`, `organizations`, `organization_members`, `organization_features`, `organization_payments`, `organization_payment_history`, `projects`, `project_clients`, `project_members`, `project_visibility_settings`, `clients`, `client_sessions`, `client_access_tokens`, `phases`, `milestones`, `site_updates`, `documents`, `media`, `issues`, `decisions`, `decision_options`, `decision_responses`, `change_orders`, `notifications`, `audit_logs`.

**Client-relevant columns (verified live):**

- `clients`: `id, organization_id, name, email (citext), phone, company, status (client_status: active|archived), created_at, updated_at`.
- `client_sessions`: `id, user_id, client_id, project_id, expires_at (NOT NULL), revoked_at, created_at`.
- `client_access_tokens`: token is stored **hashed (sha256)** in `token_hash`; `expires_at`, `revoked_at`; read only via SECURITY DEFINER RPC path.
- `project_visibility_settings`: one row per project, all boolean, default `true` except `payments` (default `false`):
  `progress, milestones, site_updates, photos, documents, issues, decisions, change_orders, payments, updated_by, updated_at`.
- `notifications`: `id, organization_id, project_id, recipient_type (owner|site_engineer|client), recipient_user_id, recipient_client_id, type, title, body, related_entity_type, related_entity_id, read_at, created_at`.

**Enums:** `site_update_status` (draft|submitted), `issue_status` (open|in_progress|resolved|closed), `change_order_status` (draft|pending_client|approved|rejected|cancelled), `change_order_response` (approved|rejected), `decision_status` (draft|sent_to_client|responded|closed), `document_category`, `document_status`, `media_entity_type` (project|site_update|issue|decision|change_order), `visibility_state` (client_visible|internal).

**Functions (SECURITY DEFINER unless noted):**
- `client_has_project_access(target uuid) → bool` — STABLE; true iff caller has a non-revoked, unexpired `client_sessions` row for that project.
- `redeem_client_token(raw_token text) → json` — hashes the token, matches `client_access_tokens`, joins `project_clients`, and inserts/returns a `client_sessions` row. Raises on invalid/expired/revoked token.
- `generate_client_access_token(...)` / `revoke_client_access_token(...)` — owner-side token lifecycle.
- `is_org_member`, `is_org_owner`, `is_project_owner`, `is_project_engineer`, `has_staff_project_access`, `is_super_admin`, `can_read_profile` — role helpers.
- `calculate_project_progress()` (trigger) — weighted milestone average → `projects.progress_percentage`.
- `toggle_project_visibility(category, value)` — SECURITY DEFINER, validates category ∈ allowed list, updates settings + writes an audit log row.
- `create_default_visibility_settings()` (trigger on project insert).
- Notification producers: `notify_site_update_submitted`, `notify_issue_events`, `notify_decision_response`, `notify_change_order_response`, all calling `notify_org_owners`. Guarded on status transitions (e.g. response only fires when `new.status` ∈ approved|rejected and `old.status` ≠ new).
- Audit triggers: `audit_issue_visibility_change`, `audit_media_visibility_change`, `audit_site_update_change`, `audit_visibility_toggle_change`, `check_overdue_organization_subscriptions`.

---

## 3. RLS policy map (per table → actor)

Verified against the live DB on 2026-08-30. `=` client policies; `+` role policies.

- **projects** = `client read accessible project: client_has_project_access(id)` (whole row readable; visibility flags are UI display gates for `progress`) · owner/admin/staff manage.
- **project_visibility_settings** = `client read: client_has_project_access(project_id)` (read-only) · owner/staff write via helper.
- **phases** = `client read: client_has_project_access AND v.milestones = true` · owner/staff.
- **milestones** = `client read: client_has_project_access AND v.milestones = true` · owner/staff.
- **site_updates** = `client read: client_has_project_access AND status='submitted' AND hidden_from_client=false AND v.site_updates=true` · owner/engineer manage, draft hidden from client.
- **documents** = `client read: client_has_project_access AND status='published' AND v.documents=true` · owner/engineer manage.
- **media** (photos) = `client read visible photos: client_has_project_access AND visibility='client_visible' AND hidden_from_client=false AND related_entity_type IN (project|site_update|issue) AND v.photos=true` · **+** `client read change order attachment media: project access AND related_entity_type='change_order' AND EXISTS(co.id=media.related_entity_id AND co.status<>'draft')` · **+** `client read decision attachment media: project access AND related_entity_type='decision' AND parent status sent/responded/closed` · engineer/owner manage + `staff read`.
- **issues** = `client read: client_has_project_access AND client_visible=true AND v.issues=true` · engineer/owner manage.
- **decisions** = `client read: client_has_project_access AND status ∈ sent_to_client|responded|closed AND v.decisions=true` · engineer/owner manage.
- **decision_options** = `client read: EXISTS(decision where status ∈ sent/responded/closed AND client_has_project_access)` — **no visibility-settings check** (finding) · owner/staff.
- **decision_responses** = read own (`responded_by_client_id` ∈ own client ids) · INSERT with_check: `responded_by_client_id ∈ own ids AND EXISTS(decision with client_has_project_access)` — **no status and no visibility check** (finding) · owner/staff read.
- **change_orders** = `client read: client_has_project_access AND status<>'draft' AND v.change_orders=true` · UPDATE using `project access AND status='pending_client'`, with_check = **project access only** — lets client write other columns/status (finding) · owner manage, staff read when status<>draft via `has_staff_project_access OR is_super_admin`.
- **notifications** = client read own (`recipient_client_id` ∈ own client ids; no INSERT policy for clients — writes via SECURITY DEFINER only) · owner read/update own (mark-as-read by `recipient_user_id=auth.uid()`).
- **clients / project_clients** = org members / owner / super admin only — **no client-facing read** (clients never read the `clients` table directly).
- **profiles** = `can_read_profile` (owner/staff/super admin); clients don’t read peers.

---

## 4. Client portal file inventory

`frontend/src/app/portal/**` (17 files) — no `portal/layout.tsx`; only route files + components:

- `[token]/page.tsx` — client component; token redemption entry.
- `dashboard/page.tsx` — server component; sections Hero → Milestones → Site Updates → Documents → Photos → Issues → Decisions → Change Orders → Footer. Fetches visibility settings first; each section gated by `show*` flag (`visibility?.x ?? true`); data via `Promise.all` + the six `getClient*` lib functions; milestones via `phases (milestones)` nested join.
- `dashboard/actions.ts` — server actions: `submitDecisionResponse`, `submitChangeOrderResponse` (validate then rely on RLS).
- `dashboard/decision-response-form.tsx`, `dashboard/change-order-response-form.tsx` — client forms.
- `dashboard/client-portal-animations.tsx`, `loading.tsx`, `error.tsx`.
- `media/[id]/route.ts` — reads `media` via RLS + explicit `visibility='client_visible' AND hidden_from_client=false` + active-session check + `photos` visibility check, then 60s signed URL from `project-media`.
- `documents/[id]/route.ts` — reads `documents` via RLS + `status='published'` + session + `documents` visibility check, then 60s signed URL from `project-documents`.

`frontend/src/lib/portal/` (session-scoped server fetchers, RLS as the gate):
`session.ts` (getClientSession), `documents.ts`, `media.ts`, `site-updates.ts`, `issues.ts`, `decisions.ts`, `change-orders.ts`.

Orders reflected in the dashboard data query set: `showDocuments/showPhotos/showSiteUpdates/showIssues/showDecisions/showChangeOrders` in `Promise.all`; `showMilestones` separately; `showProgress` gates hero only.

---

## 5. Shared-dependency map (portal → shared code)

Portal uses shared: `@/lib/supabase/server` (`createClient`) — wholesale. It does **not** use `dashboard-nav.tsx`, `lib/auth/*`, or the staff dashboard layouts. Shared files used by **both** the staff dashboards and (implicitly) the portal’s supabase client/server helpers:

- `frontend/src/lib/supabase/{client,server}.ts` — shared by all.
- `frontend/src/lib/auth/role.ts`, `frontend/src/components/shared/dashboard-nav.tsx` — staff-only.
- Any change to `lib/supabase/*` affects portal; portal itself has no exclusive shared code to guard.

Dashboard access model (staff): `/dashboard` → `getSession` → super admin → `/dashboard/admin`; owner → `/dashboard/owner`; site_engineer → `/dashboard/engineer`; else `/dashboard/client`. Single shared `dashboard/layout.tsx` (`<main className="p-8">`) + `DashboardNav`.

---

## 6. Git state (2026-08-30)

- **Current branch:** `feature/owner-dashboard` — in sync with `origin/feature/owner-dashboard`.
- **Untracked (never commit):** `seed.sql`, `supabase/.gitignore`, `supabase/config.toml`.
- **`main`** — local HEAD `d3c34a3` = cherry-pick of the change-orders portal work (`2bcd8d8`); **ahead of `origin/main` by 1, unpushed — do not push to main unless explicitly told.** `origin/main` at `b23b9d9` (p-8 layout fix).
- `feature/client-portal` is fully merged into history (no unique commits beyond base).
- Owner-dashboard-only branches/commits vs main carry: settings page + nav, back-to-dashboard links, notifications triggers, audit API upstreaming, cleanup migration, change-orders portal work.
- `frontend/src/types/database.ts` regenerated on main (`767f69d`) — shared type source.

---

## 7. Auth flow details

Staff:
- `signInWithPassword` at `/login`. No signup/forgot/OTP/verification UI. No middleware — each route/page guards itself.
- Session: Supabase cookie + JWT (`jwt_expiry=3600`); refresh-token rotation on, reuse interval 10s (config.toml).

Client:
- Open `/portal/[token]` → obtain anon user → `redeem_client_token` → `client_sessions` row bound to `auth.uid()`.
- Each portal request re-checks `client_sessions` (non-revoked, unexpired) inside RLS via `client_has_project_access`.
- Client sessions do not rotate/refresh — expiry governed by the access token’s `expires_at`. No client logout path exists.
- **Config note:** local `supabase/config.toml` has `enable_anonymous_sign_ins = false`. The hosted project must have anonymous sign-ins enabled for the portal flow to work (it demonstrably did during seeded testing).

---

## 8. Findings (audit, no fixes applied)

Confirmed on live DB 2026-08-30.

1. **`decision_options` RLS lacks the visibility gate** — client policy only requires the parent decision be in an answered/closed status + project access; it ignores `project_visibility_settings.decisions`. Options of hidden-decision projects can still be read by clients via direct API. *(Low)*
2. **`decision_responses` INSERT is not status-constrained** — with_check does not check `decision.status` nor decision visibility. A client could write a response onto a draft/closed decision if they know the id (spamming the owner notification trigger). App-level action guards the UI path, but RLS is looser. *(Medium)*
3. **`change_orders` UPDATE with_check is project-access only** — a client can mutate columns other than the response fields on a `pending_client` change order (e.g. flip status to `cancelled`/`draft`, alter amounts). UI sends only response fields; RLS should restrict to that. *(Medium)*
4. **Media attachment policies ignore media-row flags** — change-order/decision attachment reads do not require `visibility='client_visible'` or `hidden_from_client=false` (they rely only on parent status). Attachment media marked internal is still listable by clients; the signed-URL route still protects the bytes. *(Medium)*
5. **Storage `objects` legacy policies are too broad** — `Allow authenticated reads/deletes/uploads` (bucket `project-media`) and `Allow authenticated documents reads` (bucket `project-documents`) grant **any authenticated user** (incl. anonymous portal users) SELECT/DELETE on all objects in those buckets. Modern per-table policies coexist (per-project/staff/client) with object-path conditionals, and signed URL creation is gated by the portal routes, but the legacy bucket-scoped policies weaken the file layer. *(Medium/High)*
6. **`projects` client read returns the whole row** — client-accessible project rows (all columns incl. `organization_id`, budget) are readable via API; UI only renders a subset. *(Low)*
7. **`progress` visibility is UI-only** — projects RLS has no per-column/progress gating; the `progress` toggle only hides the hero bar. Column value still readable. *(Low)*
8. **Client notifications are defined but unused** — enum has `recipient_type='client'` and a client read policy exists, but no trigger writes client-addressed notifications and the portal has no inbox UI. *(Requirement gap)*
9. **`payments` visibility column exists but portal has no Payments section** — flag defaults `false`; no UI consumer. *(Requirement gap)*
10. **No client logout / no session refresh UI** — sessions expire per token; no path for the client to revoke their own session; owner can revoke via `revoke_client_access_token`.
11. **`enable_anonymous_sign_ins=false` in local config.toml** — does not affect hosted runtime, but local dev against remote will hit anonymous-signup gating. Keep config.toml untracked.

---

## 9. Completed vs pending (client dashboard owner scope)

Completed and verified (cloud DB + code):
- Portal dashboard with all current sections + visibility toggles; change-order approve/reject (E2E verified, `2bcd8d8`); decision response; documents/media signed URL routes; RLS gate for all portal reads.
- Owner-side: settings (contact + branding), clients + billing area, audit log view, notifications UI, change-order & decision management, magic-link token generation/revocation.
- Notification triggers (owner-addressed) wired for site updates, issues, change-order responses, decision responses.

Pending / not built:
- Client-facing notifications + inbox (see finding 8).
- Portal Payments section (see finding 9).
- Client session self-service (logout/rotate/expire UX) (finding 10).
- RLS hardening for findings 1–6.

---

## 10. Local run / tooling notes

- Supabase CLI v2.115.0. Live DB queries use `supabase db query --linked` (project `vkophlvkokbnsvrrkbuz`). SQL with quotes/newlines → temp `.sql` + `--file`.
- GTG does not amend into the portal; the portal owns `lib/portal/*` and `app/portal/**` only.
- `npm run build` (frontend) is the primary gate; no lint/typecheck script aliases observed (verify with package.json before running).