"use client";

import * as React from "react";
import { Building2, CalendarDays, Cpu, Download, ListChecks, Percent, Printer, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { Alert, Progress } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { budgetsStore, transactionsStore } from "@/data/mock/admin-stores";
import { projectsStore } from "@/data/mock/phase3-stores";
import { attendanceStore, divisionsStore, eventsStore, membersStore, tasksStore } from "@/data/mock/rms-stores";
import { computeAttendanceRate } from "@/features/attendance/service";
import { computeBudgetUsage, computeFinancialSummary } from "@/features/finance/service";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatRupiah } from "@/lib/utils";
import { buildCsv } from "../service";

export function AnalyticsView() {
  const { role, period } = useMockSession();
  const [members] = membersStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [events] = eventsStore.useStore();
  const [attendance] = attendanceStore.useStore();
  const [tasks] = tasksStore.useStore();
  const [projects] = projectsStore.useStore();
  const [transactions] = transactionsStore.useStore();
  const [budgets] = budgetsStore.useStore();

  const [divFilter, setDivFilter] = React.useState("all");

  if (!can(role, "analytics.read")) {
    return (
      <>
        <PageHeader title="Analytics & Reports" />
        <PermissionRestricted />
      </>
    );
  }

  const scopedMembers = divFilter === "all" ? members : members.filter((m) => m.divisionName === divFilter);
  const scopedTasks = divFilter === "all" ? tasks : tasks.filter((t) => t.division === divFilter);
  const scopedProjects = divFilter === "all" ? projects : projects.filter((p) => p.divisionName === divFilter);
  const scopedTx = divFilter === "all" ? transactions : transactions.filter((t) => t.division === divFilter);

  const activeMembers = scopedMembers.filter((m) => m.status === "active").length;
  const attendanceRate = computeAttendanceRate(attendance);
  const completedTasks = scopedTasks.filter((t) => t.status === "completed").length;
  const activeProjects = scopedProjects.filter((p) => p.status === "active").length;
  const completedProjects = scopedProjects.filter((p) => p.status === "completed").length;
  const finSummary = computeFinancialSummary(scopedTx);
  const budgetRows = computeBudgetUsage(budgets, transactions);

  const divisionReport = divisions.map((d) => {
    const dMembers = members.filter((m) => m.divisionId === d.id && m.status === "active").length;
    const dTasks = tasks.filter((t) => t.division === d.name);
    const dTasksDone = dTasks.filter((t) => t.status === "completed").length;
    const dProjects = projects.filter((p) => p.divisionId === d.id).length;
    return {
      division: d.name,
      code: d.code,
      activeMembers: dMembers,
      tasksDone: dTasksDone,
      tasksTotal: dTasks.length,
      projects: dProjects,
    };
  });

  function exportCsv() {
    const csv = buildCsv(
      ["Division", "Code", "Active Members", "Tasks Done", "Tasks Total", "Projects"],
      divisionReport.map((r) => [r.division, r.code, r.activeMembers, r.tasksDone, r.tasksTotal, r.projects]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `robotika-tus-report-${period.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV report exported");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Insight · Period ${period.name}`}
        title="Analytics & reports"
        description="Live organizational metrics aggregated directly from Members, Divisions, Events, Attendance, Tasks, Projects and Finance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select aria-label="Filter by division" value={divFilter} onChange={(e) => setDivFilter(e.target.value)}>
                <option value="all">All divisions</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
          </div>
        }
      />

      <Alert tone="info" title="Computed from local mock stores">
        All figures below are calculated dynamically from the active module stores (using only approved financial transactions). No statistics are hardcoded.
      </Alert>

      {/* Executive Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active members" value={activeMembers} caption={`of ${scopedMembers.length} total`} icon={Users} />
        <StatCard label="Divisions" value={divisions.length} caption="configured" icon={Building2} />
        <StatCard label="Events" value={events.length} caption={`attendance: ${attendanceRate !== null ? `${attendanceRate}%` : "N/A"}`} icon={CalendarDays} />
        <StatCard label="Approved balance" value={formatRupiah(finSummary.balance)} caption="income − expenses" icon={Wallet} />
        <StatCard label="Active projects" value={activeProjects} caption={`${completedProjects} completed`} icon={Cpu} />
        <StatCard label="Tasks completed" value={`${completedTasks} / ${scopedTasks.length}`} caption="across programs" icon={ListChecks} />
        <StatCard label="Attendance rate" value={attendanceRate !== null ? `${attendanceRate}%` : "N/A"} caption={`${attendance.length} records`} icon={Percent} />
        <StatCard label="Approved expenses" value={formatRupiah(finSummary.totalExpense)} caption={`income: ${formatRupiah(finSummary.totalIncome)}`} icon={Wallet} />
      </div>

      <Tabs defaultValue="divisions">
        <TabsList>
          <TabsTrigger value="divisions">Division summary</TabsTrigger>
          <TabsTrigger value="finance">Finance & budgets</TabsTrigger>
          <TabsTrigger value="projects">Projects & tasks</TabsTrigger>
        </TabsList>

        <TabsContent value="divisions">
          <Panel title="Division performance report" flush>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-line-strong bg-neutral-100/70 text-left">
                    <th className="label-mono px-4 py-2.5 text-muted">Division</th>
                    <th className="label-mono px-4 py-2.5 text-right text-muted">Active Members</th>
                    <th className="label-mono px-4 py-2.5 text-right text-muted">Projects</th>
                    <th className="label-mono px-4 py-2.5 text-right text-muted">Tasks Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {divisionReport.map((r) => (
                    <tr key={r.code}>
                      <td className="px-4 py-3 font-bold">
                        {r.division} <span className="font-mono text-xs font-normal text-muted">({r.code})</span>
                      </td>
                      <td className="tabular px-4 py-3 text-right">{r.activeMembers}</td>
                      <td className="tabular px-4 py-3 text-right">{r.projects}</td>
                      <td className="tabular px-4 py-3 text-right">
                        {r.tasksDone} / {r.tasksTotal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="finance">
          <Panel title="Budget utilization by division" description="Derived from approved expenses only">
            <div className="space-y-4">
              {budgetRows.map((b) => (
                <div key={b.id} className="space-y-1">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-bold">{b.name}</span>
                    <span className="tabular text-xs text-muted">
                      {formatRupiah(b.spent)} / {formatRupiah(b.allocated)} ({b.percent}%)
                    </span>
                  </div>
                  <Progress value={b.percent} label={b.name} />
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="projects">
          <Panel title="Project progress overview" flush>
            <ul className="divide-y divide-line">
              {scopedProjects.map((p) => (
                <li key={p.id} className="space-y-1.5 px-4 py-3">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-bold">
                      {p.name} <span className="font-normal text-xs text-muted">· {p.divisionName}</span>
                    </span>
                    <span className="tabular font-semibold">{p.progress}%</span>
                  </div>
                  <Progress value={p.progress} label={p.name} />
                </li>
              ))}
            </ul>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
