"use client";

import * as React from "react";
import { ClipboardCheck, Percent, Users, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, Progress } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { attendanceStore, eventsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/utils";
import type { AttendanceStatus } from "@/types";
import { computeAttendanceRate, upsertAttendanceRecord } from "../service";

interface MemberReportRow {
  memberId: string;
  memberName: string;
  divisionName: string;
  total: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  rate: number;
}

const statusOptions: { value: AttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "excused", label: "Excused" },
  { value: "absent", label: "Absent" },
  { value: "online_exception", label: "Online (Exception)" },
];

export function AttendanceView({ initialEventId }: { initialEventId?: string }) {
  const { role, persona, period } = useMockSession();
  const [events] = eventsStore.useStore();
  const [members] = membersStore.useStore();
  const [records, setRecords] = attendanceStore.useStore();

  const [selectedEventId, setSelectedEventId] = React.useState(initialEventId || events[0]?.id || "");
  const [selectedMemberId, setSelectedMemberId] = React.useState(members[0]?.id || "");

  if (!can(role, "attendance.read")) {
    return (
      <>
        <PageHeader title="Attendance" />
        <PermissionRestricted />
      </>
    );
  }

  const activeEvent = events.find((e) => e.id === selectedEventId) ?? events[0];
  const activeMembers = members.filter((m) => m.status === "active");
  const overallRate = computeAttendanceRate(records);

  function recordStatus(memberId: string, status: AttendanceStatus) {
    if (!activeEvent) return;
    setRecords((prev) => upsertAttendanceRecord(prev, activeEvent.id, memberId, status, persona.name));
    toast.success("Attendance updated", { description: `Marked as ${status.replace("_", " ")} (mock state)` });
  }

  const memberHistory = records
    .filter((r) => r.memberId === selectedMemberId)
    .map((r) => {
      const ev = events.find((e) => e.id === r.eventId);
      return { ...r, eventTitle: ev?.title ?? "Unknown event", eventDate: ev?.startsAt ?? "" };
    });

  const reportRows: MemberReportRow[] = activeMembers.map((m) => {
    const mRecs = records.filter((r) => r.memberId === m.id);
    const present = mRecs.filter((r) => r.status === "present" || r.status === "online_exception").length;
    const late = mRecs.filter((r) => r.status === "late").length;
    const excused = mRecs.filter((r) => r.status === "excused").length;
    const absent = mRecs.filter((r) => r.status === "absent").length;
    return {
      memberId: m.id,
      memberName: m.fullName,
      divisionName: m.divisionName,
      total: mRecs.length,
      present,
      late,
      excused,
      absent,
      rate: computeAttendanceRate(mRecs) ?? 0,
    };
  });

  const reportColumns: Column<MemberReportRow>[] = [
    { key: "memberName", header: "Member", accessor: (r) => r.memberName, sortable: true, cell: (r) => <span className="font-bold">{r.memberName}</span> },
    { key: "divisionName", header: "Division", accessor: (r) => r.divisionName, sortable: true },
    { key: "present", header: "Present", accessor: (r) => r.present, sortable: true, numeric: true },
    { key: "late", header: "Late", accessor: (r) => r.late, sortable: true, numeric: true },
    { key: "excused", header: "Excused", accessor: (r) => r.excused, sortable: true, numeric: true },
    { key: "absent", header: "Absent", accessor: (r) => r.absent, sortable: true, numeric: true },
    {
      key: "rate",
      header: "Rate",
      accessor: (r) => r.rate,
      sortable: true,
      cell: (r) =>
        r.total === 0 ? (
          <span className="text-xs text-muted">No records</span>
        ) : (
          <div className="flex items-center gap-2">
            <Progress value={r.rate} className="w-16" label={`${r.memberName} attendance`} />
            <span className="tabular text-xs font-semibold">{r.rate}%</span>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Operations · Period ${period.name}`}
        title="Attendance management"
        description="Event-based attendance recording, member history and attendance reports."
      />

      <Alert tone="warn" title="Sample attendance data (UI development only)">
        Records below are mock data for testing the interface and are NOT real Robotika TUS attendance records. Online
        participation is recorded only as a special exception.
      </Alert>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Recorded entries" value={records.length} caption="sample mock records" icon={ClipboardCheck} />
        <StatCard
          label="Overall rate"
          value={overallRate !== null ? `${overallRate}%` : "—"}
          caption="present + late + online"
          icon={Percent}
        />
        <StatCard label="Events tracked" value={new Set(records.map((r) => r.eventId)).size} caption={`of ${events.length} events`} icon={CalendarDays} />
        <StatCard label="Active members" value={activeMembers.length} caption="eligible for check-in" icon={Users} />
      </div>

      <Tabs defaultValue="event">
        <TabsList>
          <TabsTrigger value="event">Event attendance</TabsTrigger>
          <TabsTrigger value="history">Member history</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="event" className="space-y-4">
          <div className="max-w-md">
            <Select
              aria-label="Select event"
              value={activeEvent?.id ?? ""}
              onChange={(e) => setSelectedEventId(e.target.value)}
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({formatDateTime(e.startsAt)})
                </option>
              ))}
            </Select>
          </div>

          {!activeEvent ? (
            <EmptyState title="No events available" description="Create an event first to record attendance." compact />
          ) : (
            <Panel
              title={activeEvent.title}
              description={`${formatDateTime(activeEvent.startsAt)} · ${activeEvent.location}`}
              flush
            >
              <ul className="divide-y divide-line">
                {activeMembers.map((m) => {
                  const rec = records.find((r) => r.eventId === activeEvent.id && r.memberId === m.id);
                  return (
                    <li
                      key={m.id}
                      className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-[13px] font-bold">{m.fullName}</p>
                        <p className="text-xs text-muted">
                          {m.divisionName} · {m.position}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {rec && <StatusBadge status={rec.status} />}
                        <div className="w-44">
                          <Select
                            aria-label={`Attendance status for ${m.fullName}`}
                            value={rec?.status ?? ""}
                            onChange={(e) => {
                              if (e.target.value) recordStatus(m.id, e.target.value as AttendanceStatus);
                            }}
                          >
                            <option value="">Not recorded…</option>
                            {statusOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="max-w-sm">
            <Select
              aria-label="Select member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.divisionName})
                </option>
              ))}
            </Select>
          </div>

          {memberHistory.length === 0 ? (
            <EmptyState title="No attendance records for this member" description="Record attendance in the Event attendance tab." compact />
          ) : (
            <Panel title="Attendance history" flush>
              <ul className="divide-y divide-line">
                {memberHistory.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                    <div>
                      <p className="font-bold">{h.eventTitle}</p>
                      <p className="tabular text-xs text-muted">
                        {h.eventDate ? formatDateTime(h.eventDate) : "—"}
                        {h.note ? ` · ${h.note}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={h.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </TabsContent>

        <TabsContent value="reports">
          <DataTable
            caption="Attendance report by member"
            data={reportRows}
            columns={reportColumns}
            getRowId={(r) => r.memberId}
            searchPlaceholder="Search member or division…"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
