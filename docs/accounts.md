# Cost & Profit (module key `accounts`) — implemented behavior

Source of truth for how OpenBC's merged **Cost & Profit** module computes
spend, profit, hidden savings, and client collections. Replaces the old
`cost-control` + `profitability` modules (merged `20260926000000_accounts_module.sql`).

## Where the numbers come from

`accounts/actions.ts` → `getAccountsData(projectId)` reads **base tables
directly** (not the `cost_control_summary` view) so results survive shape
changes to the cost-control SQL view while the team reworks the BOQ /
cost-control modules.

Profit model per BOQ line:

| Field | Meaning |
|---|---|
| `billed`   | `boq_items.agreed_amount` — what the client pays |
| `standard` | `original_cost_amount` override, else catalog cost (`materials.standard_unit_cost` × agreed qty) for material lines; `null` when unknown (labour/work lines) |
| `spent`    | ledger spend against the line (`cost_spend_entries` grouped by `boq_item_id`) |
| `direct`   | `billed − standard` (quote / markup profit) |
| `hidden`   | `standard − spent` (bought below list price) |
| `net`      | `billed − spent` |

Totals: collapsed from the per-line values. `spent` includes the
project-level (unallocated) buckets. `hidden` also includes linked/unallocated
procurement savings and negotiated PO-level discounts. `unattributed` = `net −
direct − hidden` (lines with no `standard`, project-level spend not captured by
a saving).

> The old cost-control module used a 4-tier "original cost" resolver (override
> → latest PO price → catalog → estimate quote) via `buildOriginalCostResolver`.
> The merged module intentionally drops the PO-price tier and uses the
> catalog/override "standard cost" basis so Direct and Hidden profit stay
> separated. Labour/work lines show `—` for direct/hidden until
> `original_cost_amount` gets populated.

## Hidden savings

Detected in `getAccountsData`:

- **PO line savings** — `purchase_order_items` where the bought material has a
  catalog `standard_unit_cost` and the PO unit price is below it. Linked to a
  BOQ item via `material_requests.boq_item_id` (realized at line level), else
  treated as an unallocated procurement bucket.
- **PO-level discounts** — `purchase_orders.discount_amount > 0`, added as
  genuinely incremental savings.

## Unallocated-bucket pattern

`cost_spend_entries` is append-only (RLS grants INSERT to owners for
`source_type='manual'` only, plus SELECT; no UPDATE/DELETE policies). AFTER
INSERT triggers post source rows into the ledger:

| Trigger | Source table | `source_type` |
|---|---|---|
| `trg_post_grn_cost` | `grn_items` | `procurement_grn` |
| `trg_post_attendance_labor_cost` | `worker_attendance` | `attendance` |
| `trg_post_petty_cash_cost` | `petty_cash_expenses` | `petty_cash` |

Rows land in an unallocated bucket (instead of failing) when the source row has
no `boq_item_id`. The UI groups these buckets by `source_type` into an
"Unallocated Project Spend" block. `Total Spent` = item-level spent + all
unallocated buckets.

## Pace check

`budgetSpentPercent = totalSpent / totalBilled`; `overallWorkDonePercent` is the
average of per-line `measured_quantity / agreed_quantity` (capped at 100%).
Within ±2% → on track; spent pacing ahead → cost overrun; work pacing ahead →
ahead of budget; no billed amount → no budget set.

## Client payments

`client_payments` (added `20260924060000_client_payments.sql`) tracks money
received from the client per project: amount, date, method (`bank_transfer`,
`cheque`, `cash`, `upi`, `other`), optional reference/note, `recorded_by`. RLS:
SELECT for any staff/super-admin with project access, INSERT for the project
owner only; no UPDATE/DELETE policies (append-only).

The **Payments** tab surfaces collection KPIs (billed / collected / outstanding
/ collection rate), the "Record Client Payment" dialog (owner only), and the
payments table. This is the same `client_payments` data the old cost-control
and profitability modules each showed separately — now in one place.

## UI structure (`accounts/accounts-dashboard.tsx`)

Three flat tabs:

1. **Overview** — KPI grid (Billed / Standard / Spent / Net / Direct / Hidden),
   pace check + collections strip, profit waterfall with
   direct/hidden/unattributed breakdown, hidden-savings summary KPIs.
2. **Spend** — per-section BOQ cost table (billed / standard / spent / direct /
   hidden / net / done%), unallocated project spend buckets, append-only spend
   ledger (source filter + search), hidden-savings detail table, Record Spend
   dialog (owner only).
3. **Payments** — collection KPIs, record payment dialog (owner only), payments
   table.

## Module catalog

`20260926000000_accounts_module.sql`:
- inserts `modules` row `('accounts', 'Cost & Profit', 'erp', 'project')`,
- enables it for all organizations,
- repoints `staff_module_permissions` rows from `cost-control` /
  `profitability` → `accounts`,
- deletes the `organization_modules` + `modules` rows for the two old keys.

Old URLs `/cost-control` and `/profitability` redirect to `/accounts`.

## Migration history (money-related)

- `20260924040000_unallocated_spend_and_drop_sync.sql` — trigger rewrites,
  view recreate, PUBLIC/anon EXECUTE revokes, idempotent backfills.
- `20260924050000_remove_fuel_log.sql` — removed the dead `fuel-log` module and
  the `fuel_log` enum value via a type swap.
- `20260924060000_client_payments.sql` — client payment receipts table + RLS +
  deterministic grants.
- `20260926000000_accounts_module.sql` — merged cost-control + profitability
  into the `accounts` module.

## Verification (run after any apply)

```sql
-- totals by source; expect procurement_grn 12,000 / attendance 15,500 / petty_cash 53,055.00
select source_type, count(*), sum(amount) from public.cost_spend_entries
group by source_type order by source_type;

-- no overlap: item + project halves must equal ledger total exactly
select (select coalesce(sum(spent_amount),0) from public.cost_control_summary where not is_project_level)
     + (select coalesce(sum(spent_amount),0) from public.cost_control_summary where is_project_level)
     = (select coalesce(sum(amount),0) from public.cost_spend_entries);

-- module catalog: 1 accounts row, 0 old rows
select count(*) from public.modules where key = 'accounts';
select count(*) from public.modules where key in ('cost-control', 'profitability');

-- client payments: expect no anon grantee, 2 policies, RLS on
select grantee, string_agg(privilege_type, ',' order by privilege_type)
  from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'client_payments'
 group by grantee;
```