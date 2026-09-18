"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  IconUsers,
  IconUserCheck,
  IconBriefcase,
  IconSearch,
  IconUserPlus,
  IconEdit,
  IconUserMinus,
  IconRotateClockwise,
  IconEye,
} from "@tabler/icons-react";
import { AddEmployeeDialog } from "./add-employee-dialog";
import { EditEmployeeDialog } from "./edit-employee-dialog";
import { MarkLeftDialog } from "./mark-left-dialog";
import { RejoinDialog } from "./rejoin-dialog";
import { EmployeeProfileDialog } from "./employee-profile-dialog";
import { getStaffDirectoryData } from "../actions";
import type { HrmEmployee } from "../types";

interface StaffDirectoryClientProps {
  initialData: {
    activeEmployees: HrmEmployee[];
    formerEmployees: HrmEmployee[];
    stats: { total: number; active: number; designations: number };
    nextEmployeeNumber: string;
  };
}

export function StaffDirectoryClient({ initialData }: StaffDirectoryClientProps) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<"active" | "former">("active");
  const [searchQuery, setSearchQuery] = useState("");

  // Dialog states
  const [addOpen, setAddOpen] = useState(false);
  const [editEmployee, setEditEmployee] = useState<HrmEmployee | null>(null);
  const [markLeftEmployee, setMarkLeftEmployee] = useState<HrmEmployee | null>(null);
  const [rejoinEmployee, setRejoinEmployee] = useState<HrmEmployee | null>(null);
  const [profileEmployeeId, setProfileEmployeeId] = useState<string | null>(null);

  const refreshData = async () => {
    try {
      const refreshed = await getStaffDirectoryData();
      setData(refreshed);
    } catch (err) {
      console.error("Failed to refresh staff directory:", err);
    }
  };

  const currentList = tab === "active" ? data.activeEmployees : data.formerEmployees;

  const filteredEmployees = currentList.filter((emp) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      emp.name?.toLowerCase().includes(q) ||
      emp.designation?.toLowerCase().includes(q) ||
      emp.employee_number?.toLowerCase().includes(q) ||
      emp.phone?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Staff Directory
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            HRM · Working employees of the organization
          </p>
        </div>
        <Button
          onClick={() => setAddOpen(true)}
          className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs shrink-0"
        >
          <IconUserPlus className="h-4 w-4" />
          + Add Employee
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <IconUsers className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total Employees</p>
            <p className="text-2xl font-bold text-foreground">{data.stats.total}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <IconUserCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Active</p>
            <p className="text-2xl font-bold text-foreground">{data.stats.active}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <IconBriefcase className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Designations</p>
            <p className="text-2xl font-bold text-foreground">{data.stats.designations}</p>
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
        <div className="inline-flex rounded-lg border bg-muted p-1">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              tab === "active"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Active Employees ({data.activeEmployees.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("former")}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              tab === "former"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Former Employees ({data.formerEmployees.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, designation, ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 text-xs h-9"
          />
        </div>
      </div>

      {/* Staff Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {filteredEmployees.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            {searchQuery
              ? "No employees match your search."
              : tab === "active"
              ? "No active employees registered yet. Click '+ Add Employee' to add your first employee."
              : "No former employees found."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Designation</th>
                  {tab === "active" ? (
                    <>
                      <th className="p-3.5">Phone</th>
                      <th className="p-3.5">Date of Joining</th>
                      <th className="p-3.5">Salary</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </>
                  ) : (
                    <>
                      <th className="p-3.5">Last Salary</th>
                      <th className="p-3.5">Joined</th>
                      <th className="p-3.5">Last Working Date</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-muted/30 transition-colors group"
                  >
                    {/* Employee Name & ID */}
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => setProfileEmployeeId(emp.id)}
                        className="text-left font-semibold text-foreground hover:text-primary hover:underline flex flex-col"
                      >
                        <span>{emp.name}</span>
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {emp.employee_number}
                        </span>
                      </button>
                    </td>

                    {/* Designation */}
                    <td className="p-3.5 font-medium text-foreground">
                      {emp.designation}
                    </td>

                    {tab === "active" ? (
                      <>
                        {/* Phone */}
                        <td className="p-3.5 text-muted-foreground">{emp.phone}</td>

                        {/* Date of Joining */}
                        <td className="p-3.5 text-muted-foreground">
                          {emp.date_of_joining}
                        </td>

                        {/* Salary */}
                        <td className="p-3.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          ₹{Number(emp.current_salary).toLocaleString("en-IN")}
                        </td>

                        {/* Status Badge */}
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800 text-[10px]"
                          >
                            Active
                          </Badge>
                        </td>

                        {/* Active Actions */}
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                              onClick={() => setProfileEmployeeId(emp.id)}
                            >
                              <IconEye className="h-3.5 w-3.5" />
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                              onClick={() => setEditEmployee(emp)}
                            >
                              <IconEdit className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                              onClick={() => setMarkLeftEmployee(emp)}
                            >
                              <IconUserMinus className="h-3.5 w-3.5" />
                              Mark as Left
                            </Button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        {/* Former: Last Salary */}
                        <td className="p-3.5 font-semibold text-muted-foreground">
                          ₹{Number(emp.current_salary).toLocaleString("en-IN")}
                        </td>

                        {/* Joined */}
                        <td className="p-3.5 text-muted-foreground">
                          {emp.date_of_joining}
                        </td>

                        {/* Last Working Date */}
                        <td className="p-3.5 font-medium text-red-600 dark:text-red-400">
                          {emp.last_working_date || "—"}
                        </td>

                        {/* Status Badge */}
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800 text-[10px]"
                          >
                            Former Employee
                          </Badge>
                        </td>

                        {/* Former Actions */}
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                              onClick={() => setProfileEmployeeId(emp.id)}
                            >
                              <IconEye className="h-3.5 w-3.5" />
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800 dark:hover:bg-emerald-950/30"
                              onClick={() => setRejoinEmployee(emp)}
                            >
                              <IconRotateClockwise className="h-3.5 w-3.5" />
                              Rejoin
                            </Button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Employee Dialog */}
      <AddEmployeeDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        nextEmployeeNumber={data.nextEmployeeNumber}
        onSuccess={refreshData}
      />

      {/* Edit Employee Dialog */}
      <EditEmployeeDialog
        open={Boolean(editEmployee)}
        onOpenChange={(o) => !o && setEditEmployee(null)}
        employee={editEmployee}
        onSuccess={refreshData}
      />

      {/* Mark as Left Dialog */}
      <MarkLeftDialog
        open={Boolean(markLeftEmployee)}
        onOpenChange={(o) => !o && setMarkLeftEmployee(null)}
        employee={markLeftEmployee}
        onSuccess={refreshData}
      />

      {/* Rejoin Employee Dialog */}
      <RejoinDialog
        open={Boolean(rejoinEmployee)}
        onOpenChange={(o) => !o && setRejoinEmployee(null)}
        employee={rejoinEmployee}
        onSuccess={refreshData}
      />

      {/* Employee Profile Dialog */}
      <EmployeeProfileDialog
        open={Boolean(profileEmployeeId)}
        onOpenChange={(o) => !o && setProfileEmployeeId(null)}
        employeeId={profileEmployeeId}
      />
    </div>
  );
}
