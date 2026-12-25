"use client";

import * as React from "react";
import {
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Circle,
  ListChecks,
  Percent,
  UserRound,
  Users,
} from "lucide-react";
import {
  AnnouncementsPanel,
  Panel,
  ProgramProgressPanel,
  QuickActions,
  TaskListPanel,
  UpcomingEventsPanel,
} from "@/components/dashboard/panels";
import { AttendanceTrendChart } from "@/components/dashboard/charts";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form-controls";
import type { DashboardData } from "@/features/dashboard/repository";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { TaskItem, TaskStatus } from "@/types";

const taskColumns: Column<TaskItem>[] = [
  {
    key: "title",
    header: "Task",
    accessor: (r) => r.title,
    sortable: true,
    cell: (r) => <span className="font-bold">{r.title}</span>,
  },
  { key: "assignee", header: "Assignee", accessor: (r) => r.assignee ?? "", sortable: true },
  {
    key: "due",
    header: "Due",
    accessor: (r) => r.dueAt,
    sortable: true,
    cell: (r) => <span className="tabular">{formatDate(r.dueAt)}</span>,
  },
  {
    key: "status",
    header: "Status",
    accessor: (r) => r.status,
    sortable: true,
    cell: (r) => <StatusBadge status={r.status} />,
  },
];

const statusFilters: { value: "all" | TaskStatus; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "revision_required", label: "Revision Required" },
  { value: "completed", label: "Completed" },
];

export function KoordinatorDashboard({ data }: { data: DashboardData }) {
  const division = data.divisionProgress[0]; // mock persona: Koordinator Software
  const [status, setStatus] = React.useState<"all" | TaskStatus>("all");
  const tasks = status === "all" ? data.divisionTasks : data.divisionTasks.filter((t) => t.status === status);
  const pct = Math.round((division.tasksDone / division.tasksTotal) * 100);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Koordinator · ${division.division}`}
        title={`${division.division} division`}
        description="Members, tasks, attendance and program status for your division."
        actions={
          <QuickActions
            actions={[
              { label: "Division members", href: "/portal/members", icon: Users },
              { label: "Assign tasks", href: "/portal/tasks", icon: ListChecks },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Division members" value={division.members} icon={Users} caption="active this period" />
        <StatCard
          label="Task completion"
          value={`${pct}%`}
          icon={ListChecks}
          caption={`${division.tasksDone} of ${division.tasksTotal} tasks`}
        />
        <StatCard label="Attendance" value={`${division.attendance}%`} icon={Percent} caption="division average" />
        <StatCard
          label="Awaiting review"
          value={data.divisionTasks.filter((t) => t.status === "submitted").length}
          icon={ClipboardCheck}
          caption="submitted tasks"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Division tasks" description="Filter by status, sort by column" className="lg:col-span-2" flush>
          <div className="p-3">
            <DataTable
              caption="Division tasks"
              data={tasks}
              columns={taskColumns}
              getRowId={(r) => r.id}
              searchPlaceholder="Search tasks or assignees…"
              pageSize={5}
              emptyTitle="No tasks with this status"
              filters={
                <div className="sm:w-48">
                  <Select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "all" | TaskStatus)}
                  >
                    {statusFilters.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>
              }
            />
          </div>
        </Panel>
        <ProgramProgressPanel items={data.programProgress.slice(0, 3)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Division attendance" description="Share present per meeting">
          <AttendanceTrendChart data={data.attendanceTrend} />
        </Panel>
        <UpcomingEventsPanel
          initial={data.mockEvents.filter((e) => e.division === null || e.division === division.division)}
          divisions={[division.division]}
          title="Division events"
        />
        <AnnouncementsPanel items={data.announcements} />
      </div>
    </div>
  );
}

export function MemberDashboard({ data, role }: { data: DashboardData; role: "pengurus" | "anggota" }) {
  const attendanceTone = { Present: "ok", Late: "warn", Excused: "info", Absent: "signal" } as const;
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={role === "pengurus" ? "Pengurus" : "Anggota"}
        title="My dashboard"
        description="Your events, tasks and attendance."
        actions={
          <QuickActions
            actions={[
              { label: "My profile", href: "/portal/profile", icon: UserRound },
              { label: "Knowledge base", href: "/portal/knowledge", icon: BookOpenCheck },
            ]}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Division"
          value={data.myProfile.division}
          icon={Users}
          caption={`Member since ${data.myProfile.joinedPeriod}`}
        />
        <StatCard label="Open tasks" value={data.myProfile.tasksOpen} icon={ListChecks} caption="assigned to you" />
        <StatCard
          label="My attendance"
          value={`${data.myProfile.attendanceRate}%`}
          icon={Percent}
          caption="this period"
        />
        <StatCard
          label="Upcoming events"
          value={data.mockEvents.length}
          icon={CalendarDays}
          caption="organization & division"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TaskListPanel title="My tasks" tasks={data.myTasks} description="Assigned to you" />
        </div>
        <UpcomingEventsPanel initial={data.mockEvents} divisions={[]} canCreate={false} limit={4} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Attendance history" flush className="lg:col-span-2">
          <ul className="divide-y divide-line">
            {data.myAttendanceHistory.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                <div className="min-w-0">
                  <p className="truncate font-bold">{a.event}</p>
                  <p className="tabular text-xs text-muted">{formatDateTime(a.date)}</p>
                </div>
                <Badge tone={attendanceTone[a.status as keyof typeof attendanceTone]} dot>
                  {a.status}
                </Badge>
              </li>
            ))}
          </ul>
        </Panel>
        <AnnouncementsPanel items={data.announcements} />
      </div>
    </div>
  );
}

const stageIcon = { done: CheckCircle2, current: Circle, upcoming: Circle } as const;

export function ApplicantDashboard({ data }: { data: DashboardData }) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Applicant"
        title="My recruitment"
        description="Your progress through the Robotika TUS recruitment process."
      />
      <Alert tone="info" title="You are an applicant, not yet an official member">
        Official membership starts only after the final acceptance decision. Your access is limited to your own
        recruitment information.
      </Alert>

      <Panel
        title="Recruitment status"
        description="Registration → Interview → Trial period → Exam/Evaluation → Final decision"
      >
        <ol className="grid gap-3 md:grid-cols-5">
          {data.applicantPipeline.map((s, i) => {
            const Icon = stageIcon[s.state];
            return (
              <li
                key={s.key}
                aria-current={s.state === "current" ? "step" : undefined}
                className={cn(
                  "rounded-md border p-3",
                  s.state === "current" ? "border-signal-600 bg-signal-100/50" : "border-line bg-surface",
                  s.state === "upcoming" && "opacity-70",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="label-mono !text-[10px] text-muted">Step {i + 1}</span>
                  <Icon
                    className={cn(
                      "size-4",
                      s.state === "done"
                        ? "text-ok-700"
                        : s.state === "current"
                          ? "text-signal-600"
                          : "text-charcoal-400",
                    )}
                  />
                </div>
                <p className="mt-1.5 text-[13px] font-bold">{s.label}</p>
                <p className="mt-0.5 text-xs text-muted">{s.note}</p>
              </li>
            );
          })}
        </ol>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Schedule" description="Interview, trial period and exam sessions" flush>
          <ul className="divide-y divide-line">
            {data.applicantSchedule.map((s) => (
              <li key={s.id} className="px-4 py-3">
                <p className="text-[13px] font-bold">{s.label}</p>
                <p className="tabular mt-0.5 text-xs text-muted">
                  {formatDateTime(s.at)} · {s.kind}
                </p>
              </li>
            ))}
            <li className="px-4 py-3 text-xs text-muted">Exam schedule will be announced by the committee.</li>
          </ul>
        </Panel>
        <Panel
          title="Evaluation progress"
          description="Which components are completed (scores are not shown here)"
          flush
        >
          <ul className="divide-y divide-line">
            {data.applicantEvaluationItems.map((e) => (
              <li key={e.label} className="flex items-center justify-between px-4 py-2.5 text-[13px]">
                <span className="font-bold">{e.label}</span>
                <Badge tone={e.state === "Completed" ? "ok" : e.state === "In progress" ? "info" : "neutral"} dot>
                  {e.state}
                </Badge>
              </li>
            ))}
          </ul>
        </Panel>
        <AnnouncementsPanel items={data.announcements.slice(0, 1)} />
      </div>
    </div>
  );
}
