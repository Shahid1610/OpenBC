"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  IconPlus,
  IconLoader2,
  IconCheck,
  IconX,
  IconDownload,
  IconChevronDown,
  IconChevronRight,
  IconPencil,
  IconTrash,
} from "@tabler/icons-react";
import {
  createCompanyTransaction,
  updateCompanyTransaction,
  deleteCompanyTransaction,
} from "./actions";
import type {
  CompanyAccountsData,
  CompanyTransactionInput,
  CompanyTransactionType,
} from "./types";

interface CompanyAccountsClientProps {
  month: string;
  data: CompanyAccountsData;
}

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

const fmtMonth = (month: string) => {
  const [y, m] = month.split("-");
  const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

function SourceBadge({ source }: { source: "Project Profit" | "Payroll" | "Manual" }) {
  const styles = {
    "Project Profit": "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    Payroll: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800",
    Manual: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
  } as const;
  return (
    <Badge variant="outline" className={`font-medium text-[10px] ${styles[source]}`}>
      {source}
    </Badge>
  );
}

interface RowFormProps {
  defaults?: {
    type: CompanyTransactionType;
    entry_date: string;
    description: string;
    amount: string;
  };
  submitLabel: string;
  onSubmit: (input: CompanyTransactionInput) => Promise<void>;
  onCancel?: () => void;
}

function RowForm({ defaults, submitLabel, onSubmit, onCancel }: RowFormProps) {
  const [type, setType] = useState<CompanyTransactionType>(defaults?.type ?? "income");
  const [entryDate, setEntryDate] = useState(
    defaults?.entry_date ?? new Date().toISOString().split("T")[0]
  );
  const [description, setDescription] = useState(defaults?.description ?? "");
  const [amount, setAmount] = useState(defaults?.amount ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseFloat(amount);
    if (!description.trim()) {
      setError("Please enter a description.");
      return;
    }
    if (!amount.trim() || isNaN(parsed) || parsed <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }
    setLoading(true);
    try {
      await onSubmit({
        type,
        amount: parsed,
        entry_date: entryDate,
        description: description.trim(),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save the entry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-2 rounded-lg border border-input bg-muted/40 p-2 text-xs">
      {error && (
        <div className="rounded-md bg-destructive/15 p-2 text-xs text-destructive">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="grid gap-2 sm:grid-cols-[110px_1fr_130px_150px_auto]">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as CompanyTransactionType)}
          className="h-8 rounded-md border border-input bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
        >
          <option value="income" className="bg-background text-foreground">Income</option>
          <option value="expense" className="bg-background text-foreground">Expense</option>
        </select>
        <Input
          type="date"
          value={entryDate}
          onChange={(e) => setEntryDate(e.target.value)}
          required
          className="h-8 text-xs"
        />
        <Input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Particulars (e.g. Office rent)"
          className="h-8 text-xs"
        />
        <Input
          type="number"
          step="0.01"
          min="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="h-8 text-xs"
        />
        <div className="flex items-center gap-1.5">
          <Button type="submit" size="sm" disabled={loading} className="h-8 gap-1">
            {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : <IconCheck className="h-3.5 w-3.5" />}
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="h-8 gap-1">
              <IconX className="h-3.5 w-3.5" /> Cancel
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export function CompanyAccountsClient({ month, data }: CompanyAccountsClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [addOpen, setAddOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const toggleExpanded = (projectId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  const handleAdd = async (input: CompanyTransactionInput) => {
    const res = await createCompanyTransaction(input);
    if (!res.success) throw new Error(res.error || "Failed to add the entry.");
    setAddOpen(false);
    router.refresh();
  };

  const handleUpdate = async (input: CompanyTransactionInput) => {
    if (!editingId) return;
    const res = await updateCompanyTransaction(editingId, input);
    if (!res.success) throw new Error(res.error || "Failed to update the entry.");
    setEditingId(null);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const res = await deleteCompanyTransaction(id);
      if (!res.success) {
        alert(res.error || "Failed to delete the entry.");
        return;
      }
    } finally {
      setDeletingId(null);
    }
    router.refresh();
  };

  const handleMonthChange = (value: string) => {
    if (!value) return;
    setNavigating(true);
    router.push(`${pathname}?month=${value}`);
  };

  const editingRow = editingId
    ? data.manualRows.find((r) => r.id === editingId)
    : undefined;

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const p of data.projectRows) income += p.net;
    for (const m of data.manualRows) {
      if (m.type === "income") income += m.amount;
      else expense += m.amount;
    }
    for (const p of data.payrollRows) expense += p.total_amount;
    return { income, expense, net: income - expense };
  }, [data]);

  const exportCsv = () => {
    const rows: string[][] = [];
    rows.push(["Date", "Particulars", "Income", "Expense", "Source"]);
    for (const p of data.projectRows) {
      rows.push(["", `Profit — ${p.project_name}`, money(p.net), "", "Project Profit"]);
      const open = expanded.has(p.project_id);
      if (open) {
        if (p.direct !== null) rows.push(["", "  Direct (markup)", money(p.direct), "", "Project Profit"]);
        if (p.hidden !== null) rows.push(["", "  Hidden (savings)", money(p.hidden), "", "Project Profit"]);
      }
    }
    for (const m of data.manualRows) {
      rows.push([
        m.entry_date,
        m.description,
        m.type === "income" ? money(m.amount) : "",
        m.type === "expense" ? money(m.amount) : "",
        "Manual",
      ]);
    }
    for (const p of data.payrollRows) {
      rows.push(["", `Salaries — ${fmtMonth(p.payroll_month)}`, "", money(p.total_amount), "Payroll"]);
    }
    rows.push(["", "TOTAL", money(totals.income), money(totals.expense), ""]);
    rows.push(["", "NET", "", "", money(totals.net)]);

    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `company-accounts-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Company Accounts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Organisation income &amp; expenses for {fmtMonth(month)} — project profit and salaries are read live.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-card border rounded-xl p-1.5 shadow-xs">
            <span className="text-xs font-semibold text-muted-foreground pl-2">Month:</span>
            <Input
              type="month"
              value={month}
              onChange={(e) => handleMonthChange(e.target.value)}
              disabled={navigating}
              className="h-8 text-xs w-36 font-semibold"
            />
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv} className="h-9 gap-1.5">
            <IconDownload className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-3">
        <Card size="sm">
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-[11px] text-muted-foreground font-medium">Income</span>
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">₹{money(totals.income)}</span>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-[11px] text-muted-foreground font-medium">Expenses</span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400">₹{money(totals.expense)}</span>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="flex flex-col gap-0.5">
            <span className="text-[11px] text-muted-foreground font-medium">Net</span>
            <span className={`text-lg font-bold ${totals.net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              ₹{money(totals.net)}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Add row */}
      {addOpen ? (
        <RowForm submitLabel="Add Row" onSubmit={handleAdd} onCancel={() => setAddOpen(false)} />
      ) : (
        <Button variant="outline" size="sm" onClick={() => setAddOpen(true)} className="gap-1.5">
          <IconPlus className="h-4 w-4" /> Add Row
        </Button>
      )}

      {/* Spreadsheet */}
      <Card>
        <CardHeader className="border-b">
          <CardTitle>Month Sheet — {fmtMonth(month)}</CardTitle>
          <CardDescription>
            Columns: Date | Particulars | Income | Expense | Source. Click a project row to expand Direct / Hidden profit.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b dark:border-zinc-800">
                  <th className="py-2 pr-2 font-semibold w-[100px]">Date</th>
                  <th className="py-2 pr-2 font-semibold">Particulars</th>
                  <th className="py-2 pr-2 font-semibold text-right w-[130px]">Income</th>
                  <th className="py-2 pr-2 font-semibold text-right w-[130px]">Expense</th>
                  <th className="py-2 font-semibold w-[140px]">Source</th>
                  {data.isOwner && <th className="py-2 w-[80px]" />}
                </tr>
              </thead>
              <tbody>
                {/* Project profit rows */}
                {data.projectRows.map((p) => {
                  const open = expanded.has(p.project_id);
                  const hasBreakdown = p.direct !== null || p.hidden !== null;
                  return (
                    <ProjectRowGroup
                      key={p.project_id}
                      projectName={p.project_name}
                      net={p.net}
                      direct={p.direct}
                      hidden={p.hidden}
                      open={open}
                      onToggle={() => toggleExpanded(p.project_id)}
                      isOwner={data.isOwner}
                      hasBreakdown={hasBreakdown}
                    />
                  );
                })}

                {/* Manual rows */}
                {data.manualRows.map((m) => (
                  <tr key={m.id} className="border-b dark:border-zinc-800/60 hover:bg-muted/40">
                    <td className="py-2 pr-2 align-top">{m.entry_date}</td>
                    <td className="py-2 pr-2 align-top font-medium">{m.description}</td>
                    <td className="py-2 pr-2 text-right align-top tabular-nums">
                      {m.type === "income" ? (
                        <span className="text-emerald-600 dark:text-emerald-400">₹{money(m.amount)}</span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-2 text-right align-top tabular-nums">
                      {m.type === "expense" ? (
                        <span className="text-rose-600 dark:text-rose-400">₹{money(m.amount)}</span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-2 align-top"><SourceBadge source="Manual" /></td>
                    {data.isOwner && (
                      <td className="py-2 align-top">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setEditingId(m.id)}
                            aria-label="Edit entry"
                          >
                            <IconPencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDelete(m.id)}
                            disabled={deletingId === m.id}
                            aria-label="Delete entry"
                            className="hover:text-destructive"
                          >
                            {deletingId === m.id ? (
                              <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <IconTrash className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {/* Payroll rows */}
                {data.payrollRows.map((p) => (
                  <tr key={p.id} className="border-b dark:border-zinc-800/60 hover:bg-muted/40">
                    <td className="py-2 pr-2 align-top">{p.payroll_month}</td>
                    <td className="py-2 pr-2 align-top font-medium">
                      Salaries — {fmtMonth(p.payroll_month)}
                      <span className="ml-1.5 text-muted-foreground">({p.total_employees} staff)</span>
                    </td>
                    <td className="py-2 pr-2 text-right align-top tabular-nums" />
                    <td className="py-2 pr-2 text-right align-top tabular-nums">
                      <span className="text-rose-600 dark:text-rose-400">₹{money(p.total_amount)}</span>
                    </td>
                    <td className="py-2 pr-2 align-top"><SourceBadge source="Payroll" /></td>
                    {data.isOwner && <td />}
                  </tr>
                ))}

                {/* Totals row */}
                <tr>
                  <td className="py-2.5 pr-2" />
                  <td className="py-2.5 pr-2 font-bold">TOTAL</td>
                  <td className="py-2.5 pr-2 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    ₹{money(totals.income)}
                  </td>
                  <td className="py-2.5 pr-2 text-right font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    ₹{money(totals.expense)}
                  </td>
                  <td className="py-2.5" />
                  {data.isOwner && <td />}
                </tr>
                <tr>
                  <td className="py-2 pr-2" />
                  <td className="py-2 pr-2 font-bold">NET</td>
                  <td className={`py-2 pr-2 text-right font-bold tabular-nums ${totals.net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                    ₹{money(totals.net)}
                  </td>
                  <td className="py-2 pr-2" />
                  <td className="py-2" />
                  {data.isOwner && <td />}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Inline edit form for manual rows */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <Card className="w-full max-w-lg border-zinc-200 dark:border-zinc-800 shadow-xl">
            <CardHeader className="pb-3 border-b dark:border-zinc-800">
              <CardTitle className="text-base font-semibold">Edit Entry</CardTitle>
              <CardDescription>
                Update this manual company account entry.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <RowForm
                defaults={{
                  type: editingRow.type,
                  entry_date: editingRow.entry_date,
                  description: editingRow.description,
                  amount: String(editingRow.amount),
                }}
                submitLabel="Save Changes"
                onSubmit={handleUpdate}
                onCancel={() => setEditingId(null)}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function ProjectRowGroup({
  projectName,
  net,
  direct,
  hidden,
  open,
  onToggle,
  isOwner,
  hasBreakdown,
}: {
  projectName: string;
  net: number;
  direct: number | null;
  hidden: number | null;
  open: boolean;
  onToggle: () => void;
  isOwner: boolean;
  hasBreakdown: boolean;
}) {
  const netColor = net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
  return (
    <>
      <tr
        className="border-b dark:border-zinc-800/60 hover:bg-muted/40 cursor-pointer"
        onClick={onToggle}
      >
        <td className="py-2 pr-2 align-top text-muted-foreground">Live</td>
        <td className="py-2 pr-2 align-top font-medium flex items-center gap-1">
          {hasBreakdown ? (
            open ? (
              <IconChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <IconChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )
          ) : (
            <span className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>Profit — {projectName}</span>
        </td>
        <td className={`py-2 pr-2 text-right align-top tabular-nums ${netColor}`}>₹{money(net)}</td>
        <td className="py-2 pr-2 text-right align-top tabular-nums" />
        <td className="py-2 pr-2 align-top"><SourceBadge source="Project Profit" /></td>
        {isOwner && <td />}
      </tr>
      {open && (
        <>
          <tr className="bg-muted/30 dark:bg-muted/10">
            <td className="py-1.5 pr-2" />
            <td className="py-1.5 pr-2 pl-6 text-muted-foreground">Direct (markup)</td>
            <td className="py-1.5 pr-2 text-right tabular-nums">
              {direct !== null ? (
                <span className={direct >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                  ₹{money(direct)}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
            <td className="py-1.5 pr-2" />
            <td className="py-1.5 pr-2" />
            {isOwner && <td />}
          </tr>
          <tr className="bg-muted/30 dark:bg-muted/10 border-b dark:border-zinc-800/60">
            <td className="py-1.5 pr-2" />
            <td className="py-1.5 pr-2 pl-6 text-muted-foreground">Hidden (savings)</td>
            <td className="py-1.5 pr-2 text-right tabular-nums">
              {hidden !== null ? (
                <span className={hidden >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                  ₹{money(hidden)}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
            <td className="py-1.5 pr-2" />
            <td className="py-1.5 pr-2" />
            {isOwner && <td />}
          </tr>
        </>
      )}
    </>
  );
}