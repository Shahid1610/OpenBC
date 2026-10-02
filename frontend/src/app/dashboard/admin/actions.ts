"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/server/admin";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { todayISO, addDaysISO } from "@/lib/admin-utils";

/* =========================================================================
   Types
   ========================================================================= */

export interface OrgRow {
  id: string;
  name: string;
  status: "active" | "suspended";
  contact_email: string | null;
  contact_phone: string | null;
  registered_address: string | null;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  organization_id: string;
  plan_id: string | null;
  plan_name: string;
  billing_cycle: "monthly" | "yearly";
  amount: number;
  payment_status: string;
  due_date: string | null;
  next_billing_date: string | null;
  trial_started: string | null;
  trial_ends: string | null;
  paid_at: string | null;
  verified_at: string | null;
  verified_by: string | null;
}

export interface PaymentRow {
  id: string;
  organization_id: string;
  billing_period_start: string;
  billing_period_end: string;
  amount: number;
  due_date: string;
  grace_until: string;
  status: string;
  paid_at: string | null;
  payment_reference: string | null;
  verified_by: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
}

export interface PaymentHistoryRow {
  id: string;
  organization_id: string;
  amount: number;
  payment_status: string;
  paid_at: string | null;
  payment_method: string;
  upi_transaction_id: string | null;
  verified_by: string | null;
}

/* =========================================================================
   Shared fetchers
   ========================================================================= */

export async function fetchOrganizations(): Promise<OrgRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("organizations")
    .select("id, name, status, contact_email, contact_phone, registered_address, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as OrgRow[];
}

export async function fetchSubscriptions(): Promise<SubscriptionRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("organization_subscriptions")
    .select(
      "id, organization_id, plan_id, plan_name, billing_cycle, amount, payment_status, due_date, next_billing_date, trial_started, trial_ends, paid_at, verified_at, verified_by"
    );
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as SubscriptionRow[];
}

export async function fetchPayments(): Promise<PaymentRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("organization_payments")
    .select("*")
    .order("due_date", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as PaymentRow[];
}

export async function fetchPaymentHistory(): Promise<PaymentHistoryRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("organization_payment_history")
    .select(
      "id, organization_id, amount, payment_status, paid_at, payment_method, upi_transaction_id, verified_by"
    )
    .order("paid_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as PaymentHistoryRow[];
}

/* =========================================================================
   Dashboard
   ========================================================================= */

export interface AdminDashboardData {
  kpis: {
    total: number;
    active: number;
    suspended: number;
    onTrial: number;
    trialsExpiringSoon: number;
    overdue: number;
    monthlyRevenue: number;
    yearlyRevenue: number;
  };
  orgsByMonth: { month: string; count: number }[];
  revenueByMonth: { month: string; amount: number }[];
  recentOrgs: { id: string; name: string; status: string; created_at: string; plan: string }[];
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const [orgs, subs, history] = await Promise.all([
    fetchOrganizations(),
    fetchSubscriptions(),
    fetchPaymentHistory(),
  ]);

  const today = todayISO();
  const soon = addDaysISO(7);

  const onTrial = subs.filter(
    (s) => s.payment_status === "trial" && !!s.trial_ends && s.trial_ends >= today
  );
  const trialsExpiring = subs.filter(
    (s) =>
      s.payment_status === "trial" &&
      !!s.trial_ends &&
      s.trial_ends >= today &&
      s.trial_ends <= soon
  );

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  let monthlyRevenue = 0;
  let yearlyRevenue = 0;
  for (const h of history) {
    if (!h.paid_at) continue;
    const paid = new Date(h.paid_at);
    if (paid >= monthStart) monthlyRevenue += Number(h.amount ?? 0);
    if (paid >= yearStart) yearlyRevenue += Number(h.amount ?? 0);
  }

  // Orgs created over the last 12 months
  const monthKeys: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const orgsByMonth = monthKeys.map((key) => ({
    month: key,
    count: orgs.filter((o) => o.created_at.slice(0, 7) === key).length,
  }));

  const revenueByMonth = monthKeys.map((key) => {
    let amount = 0;
    for (const h of history) {
      if (h.paid_at && h.paid_at.slice(0, 7) === key) {
        amount += Number(h.amount ?? 0);
      }
    }
    return { month: key, amount };
  });

  const recentOrgs = orgs
    .slice(0, 6)
    .map((o) => ({
      id: o.id,
      name: o.name,
      status: o.status,
      created_at: o.created_at,
      plan: subs.find((s) => s.organization_id === o.id)?.plan_name ?? "—",
    }));

  return {
    kpis: {
      total: orgs.length,
      active: orgs.filter((o) => o.status === "active").length,
      suspended: orgs.filter((o) => o.status === "suspended").length,
      onTrial: onTrial.length,
      trialsExpiringSoon: trialsExpiring.length,
      overdue: subs.filter((s) => s.payment_status === "overdue").length,
      monthlyRevenue,
      yearlyRevenue,
    },
    orgsByMonth,
    revenueByMonth,
    recentOrgs,
  };
}

/* =========================================================================
   Builders — catalog + org detail data
   ========================================================================= */

export interface PlanRow {
  id: string;
  name: string;
  description: string | null;
  monthly_amount: number;
  yearly_amount: number;
  module_keys: string[];
  features: Record<string, unknown>;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
}

export interface ModuleRow {
  key: string;
  name: string;
  category: string;
  scope: string;
  requires_modules: string[] | null;
  is_addon: boolean;
}

export interface OrgBuildersRow {
  org: OrgRow & {
    contact_email: string | null;
    contact_phone: string | null;
    registered_address: string | null;
  };
  subscription: SubscriptionRow | null;
  payment: PaymentRow | null;
  enabledModules: string[];
  projectsCount: number;
  staffCount: number;
}

export interface OrgDetail {
  org: OrgBuildersRow["org"];
  subscription: SubscriptionRow | null;
  enabledModules: (ModuleRow & { enabled: boolean })[];
  owners: { id: string; full_name: string; email: string; phone: string | null }[];
  projects: { id: string; name: string; location: string | null; status: string; created_at: string }[];
  memberCount: number;
  payments: PaymentRow[];
  paymentHistory: PaymentHistoryRow[];
  recentAudit: {
    id: string; action: string; entity_type: string | null; entity_id: string | null;
    actor_type: string | null; created_at: string;
  }[];
  recentBackups: { id: string; status: string; started_at: string | null; completed_at: string | null }[];
}

export async function fetchPlans(): Promise<PlanRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .order("monthly_amount", { ascending: true });
  if (error) throw new Error(friendlyDbError(error, "Failed to load plans."));
  return (data ?? []) as PlanRow[];
}

export async function fetchModuleCatalog(): Promise<ModuleRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("modules")
    .select("key, name, category, scope, requires_modules, is_addon")
    .order("name", { ascending: true });
  if (error) throw new Error(friendlyDbError(error, "Failed to load modules."));
  return (data ?? []) as ModuleRow[];
}

export async function fetchEnabledModuleKeys(orgIds?: string[]): Promise<Map<string, string[]>> {
  const { supabase } = await requireSuperAdmin();
  let query = supabase
    .from("organization_modules")
    .select("organization_id, module_key")
    .eq("enabled", true);
  if (orgIds && orgIds.length > 0) {
    query = query.in("organization_id", orgIds);
  }
  const { data, error } = await query;
  if (error) throw new Error(friendlyDbError(error, "Failed to load module enablements."));
  const map = new Map<string, string[]>();
  for (const row of data ?? []) {
    const list = map.get(row.organization_id) ?? [];
    list.push(row.module_key);
    map.set(row.organization_id, list);
  }
  return map;
}

export async function fetchProjectsCounts(orgIds: string[]): Promise<Map<string, number>> {
  const { supabase } = await requireSuperAdmin();
  if (orgIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("projects")
    .select("organization_id")
    .in("organization_id", orgIds);
  if (error) throw new Error(friendlyDbError(error, "Failed to load project counts."));
  const map = new Map<string, number>();
  for (const row of data ?? []) {
    map.set(row.organization_id, (map.get(row.organization_id) ?? 0) + 1);
  }
  return map;
}

export async function fetchStaffCounts(orgIds: string[]): Promise<Map<string, number>> {
  const { supabase } = await requireSuperAdmin();
  if (orgIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("status", "active")
    .in("organization_id", orgIds);
  if (error) throw new Error(friendlyDbError(error, "Failed to load staff counts."));
  const map = new Map<string, number>();
  for (const row of data ?? []) {
    map.set(row.organization_id, (map.get(row.organization_id) ?? 0) + 1);
  }
  return map;
}

export async function fetchBuilders(): Promise<OrgBuildersRow[]> {
  const orgs = await fetchOrganizations();
  const [subs, payments, moduleMap, projects, staff] = await Promise.all([
    fetchSubscriptions(),
    fetchPayments(),
    fetchEnabledModuleKeys(),
    fetchProjectsCounts(orgs.map((o) => o.id)),
    fetchStaffCounts(orgs.map((o) => o.id)),
  ]);

  return orgs.map((org) => {
    const subscription = subs.find((s) => s.organization_id === org.id) ?? null;
    const openPayments = payments
      .filter((p) => p.organization_id === org.id)
      .sort((a, b) => (a.due_date < b.due_date ? 1 : -1));
    const latest = openPayments[0] ?? null;
    return {
      org: {
        ...org,
      },
      subscription,
      payment: latest,
      enabledModules: moduleMap.get(org.id) ?? [],
      projectsCount: projects.get(org.id) ?? 0,
      staffCount: staff.get(org.id) ?? 0,
    };
  });
}

export async function fetchOrgDetail(orgId: string): Promise<OrgDetail | null> {
  const { supabase } = await requireSuperAdmin();

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select("id, name, status, contact_email, contact_phone, registered_address, created_at")
    .eq("id", orgId)
    .maybeSingle();
  if (orgError) throw new Error(friendlyDbError(orgError, "Failed to load the organization."));
  if (!org) return null;
  const og = org as OrgBuildersRow["org"];

  const [{ data: subsData, error: subsErr }, { data: modulesData, error: modErr }] =
    await Promise.all([
      supabase
        .from("organization_subscriptions")
        .select(
          "id, organization_id, plan_id, plan_name, billing_cycle, amount, payment_status, due_date, next_billing_date, trial_started, trial_ends, paid_at, verified_at, verified_by"
        )
        .eq("organization_id", orgId)
        .maybeSingle(),
      supabase
        .from("organization_modules")
        .select("module_key, enabled")
        .eq("organization_id", orgId),
    ]);
  if (subsErr) throw new Error(friendlyDbError(subsErr, "Failed to load the subscription."));
  if (modErr) throw new Error(friendlyDbError(modErr, "Failed to load modules."));

  const subscription = (subsData as SubscriptionRow | null) ?? null;

  const catalog = await fetchModuleCatalog();
  const enabledMap = new Map((modulesData ?? []).map((m) => [m.module_key, m.enabled]));
  const enabledModules = catalog.map((m) => ({
    ...m,
    enabled: enabledMap.get(m.key) ?? false,
  }));

  const memberRes = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", orgId)
    .eq("role", "owner");
  const ownerIds = (memberRes.data ?? []).map((m) => m.user_id as string);

  const [{ data: owners, error: ownersErr }, { data: projects, error: projErr }] =
    await Promise.all([
      ownerIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, full_name, email, phone")
            .in("id", ownerIds)
        : Promise.resolve({ data: [] as unknown[], error: null }),
      supabase
        .from("projects")
        .select("id, name, location, status, created_at")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false }),
    ]);
  if (ownersErr) throw new Error(friendlyDbError(ownersErr, "Failed to load owners."));
  if (projErr) throw new Error(friendlyDbError(projErr, "Failed to load projects."));

  const { count: memberCount } = await supabase
    .from("organization_members")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("status", "active");

  const [payments, paymentHistory, recently, backups] = await Promise.all([
    supabase
      .from("organization_payments")
      .select("*")
      .eq("organization_id", orgId)
      .order("due_date", { ascending: false }),
    supabase
      .from("organization_payment_history")
      .select("id, organization_id, amount, payment_status, paid_at, payment_method, upi_transaction_id, verified_by")
      .eq("organization_id", orgId)
      .order("paid_at", { ascending: false })
      .limit(20),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, actor_type, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("backup_records")
      .select("id, status, started_at, completed_at")
      .eq("organization_id", orgId)
      .order("started_at", { ascending: false })
      .limit(5),
  ]);

  return {
    org: og,
    subscription,
    enabledModules,
    owners: (owners ?? []) as OrgDetail["owners"],
    projects: (projects ?? []) as OrgDetail["projects"],
    memberCount: memberCount ?? 0,
    payments: (payments.data ?? []) as PaymentRow[],
    paymentHistory: (paymentHistory.data ?? []) as PaymentHistoryRow[],
    recentAudit: (recently.data ?? []) as OrgDetail["recentAudit"],
    recentBackups: (backups.data ?? []) as OrgDetail["recentBackups"],
  };
}

export async function fetchAccounts(): Promise<
  (OrgBuildersRow & { payments: PaymentRow[] })[]
> {
  const rows = await fetchBuilders();
  const payments = await fetchPayments();
  const byOrg = new Map<string, PaymentRow[]>();
  for (const p of payments) {
    const list = byOrg.get(p.organization_id) ?? [];
    list.push(p);
    byOrg.set(p.organization_id, list);
  }
  return rows.map((r) => ({ ...r, payments: byOrg.get(r.org.id) ?? [] }));
}

/* =========================================================================
   Builders — provisioning + org mutations
   ========================================================================= */

export interface ProvisionInput {
  org_name: string;
  contact_email?: string;
  contact_phone?: string;
  registered_address?: string;
  owner_full_name: string;
  owner_email: string;
  owner_password: string;
  plan_id: string;
  billing_cycle: "monthly" | "yearly";
  module_keys: string[];
  trial_days: number;
}

export type ActionResponse<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function provisionOrganization(
  input: ProvisionInput
): Promise<ActionResponse<string>> {
  try {
    const { supabase } = await requireSuperAdmin();
    if (!input.org_name.trim()) return { success: false, error: "Company name is required." };
    if (!input.owner_email.trim()) return { success: false, error: "Owner email is required." };
    if (input.owner_password.length < 6)
      return { success: false, error: "Password must be at least 6 characters." };
    if (!input.plan_id) return { success: false, error: "Please select a subscription plan." };
    if (input.billing_cycle !== "monthly" && input.billing_cycle !== "yearly")
      return { success: false, error: "Select a billing cycle." };

    const { data, error } = await supabase.rpc("admin_provision_org", {
      p_org_name: input.org_name.trim(),
      p_contact_email: input.contact_email?.trim() || null,
      p_contact_phone: input.contact_phone?.trim() || null,
      p_registered_address: input.registered_address?.trim() || null,
      p_owner_full_name: input.owner_full_name.trim() || null,
      p_owner_email: input.owner_email.trim().toLowerCase(),
      p_owner_password: input.owner_password,
      p_plan_id: input.plan_id,
      p_billing_cycle: input.billing_cycle,
      p_module_keys: input.module_keys,
      p_trial_days: Math.max(0, Number(input.trial_days) || 0),
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to onboard the organization.") };
    revalidatePath("/dashboard/admin");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: data as string };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to onboard the organization." };
  }
}

export async function setOrgStatus(
  orgId: string,
  status: "active" | "suspended"
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_set_org_status", {
      p_org_id: orgId,
      p_status: status,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to update organization status.") };
    revalidatePath("/dashboard/admin");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update organization status." };
  }
}

export async function extendSubscription(
  orgId: string,
  days: number,
  reason: string
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    if (!days || days <= 0) return { success: false, error: "Enter a positive number of days." };
    const { error } = await supabase.rpc("admin_extend_subscription", {
      p_org_id: orgId,
      p_days: Math.floor(days),
      p_reason: reason.trim() || null,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to extend the subscription.") };
    revalidatePath("/dashboard/admin/subscriptions");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to extend the subscription." };
  }
}

export async function renewSubscription(orgId: string): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_renew_subscription", {
      p_org_id: orgId,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to renew the subscription.") };
    revalidatePath("/dashboard/admin/subscriptions");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to renew the subscription." };
  }
}

export async function changePlan(
  orgId: string,
  planId: string
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_change_plan", {
      p_org_id: orgId,
      p_plan_id: planId,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to change the plan.") };
    revalidatePath("/dashboard/admin/subscriptions");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to change the plan." };
  }
}

export async function recordPayment(input: {
  orgId: string;
  amount: number;
  method: "upi" | "bank_transfer" | "card" | "payment_gateway";
  reference?: string;
}): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    if (!input.amount || input.amount <= 0) return { success: false, error: "Enter a valid amount." };
    const { error } = await supabase.rpc("admin_record_payment", {
      p_org_id: input.orgId,
      p_amount: input.amount,
      p_paid_via: input.method,
      p_reference: input.reference?.trim() || null,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to record the payment.") };
    revalidatePath("/dashboard/admin/accounts");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to record the payment." };
  }
}

export async function toggleOrgModule(
  orgId: string,
  moduleKey: string,
  enabled: boolean
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_toggle_org_module", {
      p_org_id: orgId,
      p_module_key: moduleKey,
      p_enabled: enabled,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to update the module.") };
    revalidatePath("/dashboard/admin/erp-modules");
    revalidatePath("/dashboard/admin/builders");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update the module." };
  }
}

/* =========================================================================
   Settings — platform configuration + plans
   ========================================================================= */

export interface PlatformSettingsRow {
  id: boolean;
  platform_name: string;
  registration_mode: "open" | "invite_only" | "closed";
  default_trial_days: number;
  default_grace_days: number;
  default_plan_id: string | null;
  backup_schedule: string;
  backup_retention_days: number;
  email_sender_name: string;
  email_sender_address: string | null;
  updated_at: string;
}

export async function fetchPlatformSettings(): Promise<PlatformSettingsRow | null> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("platform_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error(friendlyDbError(error, "Failed to load platform settings."));
  return (data ?? null) as PlatformSettingsRow | null;
}

export async function updatePlatformSettings(
  input: Partial<Omit<PlatformSettingsRow, "id" | "updated_at">>
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase
      .from("platform_settings")
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq("id", true);
    if (error) return { success: false, error: friendlyDbError(error, "Failed to save settings.") };
    revalidatePath("/dashboard/admin/settings");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to save settings." };
  }
}

export interface PlanSaveInput {
  id?: string;
  name: string;
  monthly_amount: number;
  yearly_amount: number;
  features: Record<string, unknown>;
  is_active: boolean;
}

export async function savePlan(input: PlanSaveInput): Promise<ActionResponse<string>> {
  try {
    const { supabase } = await requireSuperAdmin();
    if (!input.name.trim()) return { success: false, error: "Plan name is required." };
    if (input.id) {
      const { data, error } = await supabase
        .from("plans")
        .update({
          name: input.name.trim(),
          monthly_amount: input.monthly_amount,
          yearly_amount: input.yearly_amount,
          features: input.features,
          is_active: input.is_active,
        })
        .eq("id", input.id)
        .select("id")
        .single();
      if (error) return { success: false, error: friendlyDbError(error, "Failed to update the plan.") };
      revalidatePath("/dashboard/admin/settings");
      return { success: true, data: data.id as string };
    }
    const { data, error } = await supabase
      .from("plans")
      .insert({
        name: input.name.trim(),
        monthly_amount: input.monthly_amount,
        yearly_amount: input.yearly_amount,
        features: input.features,
        is_active: input.is_active,
      })
      .select("id")
      .single();
    if (error) return { success: false, error: friendlyDbError(error, "Failed to create the plan.") };
    revalidatePath("/dashboard/admin/settings");
    return { success: true, data: data.id as string };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to save the plan." };
  }
}

export async function setDefaultPlan(
  planId: string | null
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error: clearErr } = await supabase
      .from("plans")
      .update({ is_default: false })
      .eq("is_default", true);
    if (clearErr) return { success: false, error: friendlyDbError(clearErr, "Failed to update default plan.") };
    if (planId) {
      const { error: setErr } = await supabase
        .from("plans")
        .update({ is_default: true })
        .eq("id", planId);
      if (setErr) return { success: false, error: friendlyDbError(setErr, "Failed to update default plan.") };
      const { error: settingsErr } = await supabase
        .from("platform_settings")
        .update({ default_plan_id: planId })
        .eq("id", true);
      if (settingsErr) return { success: false, error: friendlyDbError(settingsErr, "Failed to update settings.") };
    } else {
      const { error: settingsErr } = await supabase
        .from("platform_settings")
        .update({ default_plan_id: null })
        .eq("id", true);
      if (settingsErr) return { success: false, error: friendlyDbError(settingsErr, "Failed to update settings.") };
    }
    revalidatePath("/dashboard/admin/settings");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update default plan." };
  }
}

/* =========================================================================
   Security — super admin management
   ========================================================================= */

export interface SuperAdminRow {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  is_super_admin: boolean;
  created_at: string;
}

export async function fetchSuperAdmins(): Promise<SuperAdminRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, is_super_admin, created_at")
    .eq("is_super_admin", true)
    .order("created_at", { ascending: true });
  if (error) throw new Error(friendlyDbError(error, "Failed to load super admins."));
  return (data ?? []) as SuperAdminRow[];
}

export async function searchProfileByEmail(
  email: string
): Promise<SuperAdminRow | null> {
  try {
    const { supabase } = await requireSuperAdmin();
    if (!email.trim()) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, is_super_admin, created_at")
      .ilike("email", email.trim().toLowerCase())
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return (data ?? null) as SuperAdminRow | null;
  } catch {
    return null;
  }
}

export async function setSuperAdmin(
  userId: string,
  isAdmin: boolean
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_set_super_admin", {
      p_user_id: userId,
      p_is_admin: isAdmin,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to update admin access.") };
    revalidatePath("/dashboard/admin/security");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update admin access." };
  }
}

/* =========================================================================
   Backup + Maintenance
   ========================================================================= */

export interface BackupRecordRow {
  id: string;
  organization_id: string | null;
  scope: string;
  status: string;
  note: string | null;
  size_bytes: number | null;
  storage_path: string | null;
  created_by: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export async function fetchBackupRecords(): Promise<BackupRecordRow[]> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("backup_records")
    .select("id, organization_id, scope, status, note, size_bytes, storage_path, created_by, started_at, completed_at")
    .order("started_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(friendlyDbError(error, "Failed to load backup records."));
  return (data ?? []) as BackupRecordRow[];
}

export async function triggerBackup(
  scope: "global" | "org",
  orgId: string | null,
  note: string
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireSuperAdmin();
    const { error } = await supabase.rpc("admin_trigger_backup", {
      p_org_id: orgId,
      p_scope: scope,
      p_note: note.trim() || null,
    });
    if (error) return { success: false, error: friendlyDbError(error, "Failed to start the backup.") };
    revalidatePath("/dashboard/admin/backup");
    return { success: true, data: undefined };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to start the backup." };
  }
}

export async function fetchMaintenanceStats(): Promise<{
  dbSizeBytes: number;
  totalUsers: number;
  orgStorageUsedBytes: number;
}> {
  const { supabase } = await requireSuperAdmin();
  const [dbSize, users] = await Promise.all([
    supabase
      .rpc("admin_estimate_total_db_size")
      .then((r) => (r.error ? null : Number(r.data))),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);
  let orgStorageUsedBytes = 0;
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    for (const bucket of buckets ?? []) {
      const { data, error } = await supabase.storage.from(bucket.name).list("", {
        limit: 1000,
        offset: 0,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) continue;
      let size = 0;
      for (const item of data ?? []) {
        if (item.metadata) {
          size += Number((item.metadata as { size?: number }).size ?? 0);
        }
      }
      orgStorageUsedBytes += size;
    }
  } catch {
    // storage listing is best-effort
  }
  return {
    dbSizeBytes: dbSize ?? 0,
    totalUsers: users.count ?? 0,
    orgStorageUsedBytes,
  };
}

/* =========================================================================
   Audit Logs
   ========================================================================= */

export interface AuditEntryRow {
  id: string;
  organization_id: string | null;
  actor_type: string | null;
  actor_user_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  action: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export async function fetchAuditLogs(): Promise<{
  orgNames: Record<string, string>;
  entries: (AuditEntryRow & { orgName: string | null })[];
}> {
  const { supabase } = await requireSuperAdmin();
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, organization_id, actor_type, actor_user_id, entity_type, entity_id, action, before_data, after_data, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(friendlyDbError(error, "Failed to load audit logs."));

  const orgIds = [...new Set((data ?? []).map((e) => e.organization_id).filter(Boolean))];
  const orgNames: Record<string, string> = {};
  if (orgIds.length > 0) {
    const { data: orgs } = await supabase
      .from("organizations")
      .select("id, name")
      .in("id", orgIds as string[]);
    for (const o of orgs ?? []) orgNames[o.id] = o.name;
  }

  const entries = (data ?? []).map((e) => ({
    ...(e as AuditEntryRow),
    orgName: e.organization_id ? orgNames[e.organization_id] ?? null : null,
  }));

  return { orgNames, entries };
}