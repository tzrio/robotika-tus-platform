"use client";

import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  ListChecks,
  Mail,
  Users,
  Wallet,
  Building2,
  Percent,
  Gauge,
} from "lucide-react";
import { AttendanceTrendChart, FinanceChart, LettersChart } from "@/components/dashboard/charts";
import {
  ActivityFeedPanel,
  AnnouncementsPanel,
  ApprovalsPanel,
  Panel,
  ProgramProgressPanel,
  QuickActions,
  TransactionsPanel,
  UpcomingEventsPanel,
} from "@/components/dashboard/panels";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Progress } from "@/components/ui/feedback";
import type { DashboardData } from "@/features/dashboard/repository";
import type { DivisionProgress } from "@/data/mock/portal";
import { formatRupiah } from "@/lib/utils";

const divisionColumns: Column<DivisionProgress>[] = [
  {
    key: "division",
    header: "Division",
    accessor: (r) => r.division,
    sortable: true,
    cell: (r) => <span className="font-bold">{r.division}</span>,
  },
  { key: "members", header: "Members", accessor: (r) => r.members, sortable: true, numeric: true },
  {
    key: "tasks",
    header: "Tasks",
    accessor: (r) => r.tasksDone / r.tasksTotal,
    sortable: true,
    cell: (r) => {
      const pct = Math.round((r.tasksDone / r.tasksTotal) * 100);
      return (
        <div className="flex items-center gap-2">
          <Progress value={pct} className="w-16 sm:w-24" label={`${r.division} task completion`} />
          <span className="tabular text-xs text-muted">
            {r.tasksDone}/{r.tasksTotal}
          </span>
        </div>
      );
    },
  },
  {
    key: "attendance",
    header: "Attendance",
    accessor: (r) => r.attendance,
    sortable: true,
    numeric: true,
    cell: (r) => `${r.attendance}%`,
  },
];

function DivisionOverview({ data }: { data: DashboardData }) {
  return (
    <Panel
      title="Division overview"
      description="Members, task completion and attendance"
      className="lg:col-span-2"
      flush
      action={{ label: "Divisions", href: "/portal/divisions" }}
    >
      <div className="p-3">
        <DataTable
          caption="Division overview"
          data={data.divisionProgress}
          columns={divisionColumns}
          getRowId={(r) => r.division}
          hideToolbar
          pageSize={10}
        />
      </div>
    </Panel>
  );
}

const avgAttendance = (data: DashboardData) =>
  Math.round(data.attendanceTrend.reduce((s, p) => s + p.rate, 0) / data.attendanceTrend.length);

export function KetuaDashboard({ data }: { data: DashboardData }) {
  const divisions = data.divisionProgress.map((d) => d.division);
  const events = data.mockEvents;
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Ketua"
        title="Organization overview"
        description="Key figures for the current management period."
        actions={
          <QuickActions
            actions={[
              { label: "Members", href: "/portal/members", icon: Users },
              { label: "Reports", href: "/portal/analytics", icon: Gauge },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Active members"
          value={data.activeMembers}
          caption={`of ${data.registeredMembers} registered`}
          icon={Users}
        />
        <StatCard label="Divisions" value={data.divisionCount} caption="all active" icon={Building2} />
        <StatCard
          label="Avg. attendance"
          value={`${avgAttendance(data)}%`}
          caption="last 8 meetings"
          icon={Percent}
          delta={{ value: "3 pts", direction: "up" }}
        />
        <StatCard
          label="Pending approvals"
          value={data.pendingApprovals.length}
          caption="need your decision"
          icon={ClipboardCheck}
        />
        <StatCard
          label="Cash balance"
          value={formatRupiah(data.financeSummary.balance)}
          caption="as of today"
          icon={Wallet}
          className="col-span-2 lg:col-span-1"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <DivisionOverview data={data} />
        <ApprovalsPanel items={data.pendingApprovals} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Attendance trend" description="Share of members present per meeting">
          <AttendanceTrendChart data={data.attendanceTrend} />
        </Panel>
        <ProgramProgressPanel items={data.programProgress} />
        <Panel title="Financial overview" description="Income vs. expense, Rp millions">
          <FinanceChart data={data.financeMonthly} />
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <UpcomingEventsPanel initial={events} divisions={divisions} />
        </div>
        <AnnouncementsPanel items={data.announcements} />
        <ActivityFeedPanel items={data.recentActivity} />
      </div>
    </div>
  );
}

export function WakilKetuaDashboard({ data }: { data: DashboardData }) {
  const divisions = data.divisionProgress.map((d) => d.division);
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Wakil Ketua"
        title="Coordination overview"
        description="Division progress, programs and activity monitoring."
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active members"
          value={data.activeMembers}
          icon={Users}
          caption={`${data.divisionCount} divisions`}
        />
        <StatCard
          label="Programs running"
          value={data.programProgress.length}
          icon={ListChecks}
          caption="this period"
        />
        <StatCard label="Upcoming events" value={data.mockEvents.length} icon={CalendarDays} caption="next 30 days" />
        <StatCard
          label="Pending coordination"
          value={data.pendingApprovals.length}
          icon={ClipboardCheck}
          caption="items to follow up"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <DivisionOverview data={data} />
        <ProgramProgressPanel items={data.programProgress} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <UpcomingEventsPanel initial={data.mockEvents} divisions={divisions} title="Upcoming programs & events" />
        <ApprovalsPanel items={data.pendingApprovals} title="Pending coordination" />
        <ActivityFeedPanel items={data.recentActivity} title="Activity monitoring" />
      </div>
    </div>
  );
}

export function SekretarisDashboard({ data }: { data: DashboardData }) {
  const letterApprovals = data.pendingApprovals.filter((a) => a.kind === "Letter" || a.kind === "Document");
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Sekretaris"
        title="Administration"
        description="Documents, correspondence and organizational records."
        actions={
          <QuickActions
            actions={[
              { label: "Letters", href: "/portal/letters", icon: Mail },
              { label: "Documents", href: "/portal/documents", icon: FileText },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Documents"
          value={data.documentStats.total}
          caption={`+${data.documentStats.thisMonth} this month`}
          icon={FileText}
        />
        <StatCard label="Incoming letters" value={data.letterStats.incoming} caption="this month" icon={Mail} />
        <StatCard label="Outgoing letters" value={data.letterStats.outgoing} caption="this month" icon={Mail} />
        <StatCard
          label="Pending approval"
          value={data.letterStats.pendingApproval}
          caption="letters"
          icon={ClipboardCheck}
        />
        <StatCard
          label="Archived records"
          value={data.letterStats.archived}
          caption="letters in archive"
          icon={Building2}
          className="col-span-2 lg:col-span-1"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Correspondence volume"
          description="Incoming vs. outgoing letters per month"
          className="lg:col-span-2"
        >
          <LettersChart data={data.letterStats.monthly} />
        </Panel>
        <Panel title="Letters by category" description="Numbering resets every year" flush>
          <ul className="divide-y divide-line">
            {data.letterStats.byCategory.map((c) => (
              <li key={c.code} className="flex items-center justify-between gap-2 px-4 py-2.5 text-[13px]">
                <span>
                  <span className="mr-2 inline-block w-9 font-mono text-xs font-bold text-signal-700">{c.code}</span>
                  {c.name}
                </span>
                <span className="tabular font-bold">{c.count}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <ApprovalsPanel items={letterApprovals} title="Letters & documents pending approval" />
        <Panel title="Administrative deadlines" flush>
          <ul className="divide-y divide-line">
            {data.administrativeDeadlines.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]">
                <span className="font-bold">{d.title}</span>
                <span className="tabular shrink-0 text-xs text-muted">
                  {new Date(d.dueAt).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    timeZone: "Asia/Jakarta",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <ActivityFeedPanel items={data.recentActivity} title="Records activity" />
      </div>
    </div>
  );
}

export function BendaharaDashboard({ data }: { data: DashboardData }) {
  const f = data.financeSummary;
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bendahara"
        title="Finance"
        description="Cash position, transactions and budget usage."
        actions={
          <QuickActions
            actions={[
              { label: "Finance module", href: "/portal/finance", icon: Wallet },
              { label: "Reports", href: "/portal/analytics", icon: Gauge },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Cash balance"
          value={formatRupiah(f.balance)}
          icon={Wallet}
          caption="current"
          className="col-span-2 lg:col-span-1"
        />
        <StatCard
          label="Income (month)"
          value={formatRupiah(f.incomeMonth)}
          icon={Wallet}
          delta={{ value: "up", direction: "up" }}
        />
        <StatCard label="Expenses (month)" value={formatRupiah(f.expenseMonth)} icon={Wallet} />
        <StatCard label="Budget used" value={`${f.budgetUsedPercent}%`} icon={Percent} caption="of annual allocation" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Income & expenses" description="Rp millions per month" className="lg:col-span-2">
          <FinanceChart data={data.financeMonthly} />
        </Panel>
        <Panel title="Budget by division" description="Spent of allocated" flush>
          <ul className="divide-y divide-line">
            {data.budgetByDivision.map((b) => {
              const pct = Math.round((b.spent / b.allocated) * 100);
              return (
                <li key={b.division} className="space-y-1.5 px-4 py-3">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-bold">{b.division}</span>
                    <span className="tabular text-xs text-muted">{pct}%</span>
                  </div>
                  <Progress value={pct} label={`${b.division} budget used`} />
                  <p className="tabular text-xs text-muted">
                    {formatRupiah(b.spent)} / {formatRupiah(b.allocated)}
                  </p>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <TransactionsPanel items={data.recentTransactions} />
        <ApprovalsPanel items={data.pendingApprovals.filter((a) => a.kind === "Budget")} title="Budget requests" />
      </div>
    </div>
  );
}
