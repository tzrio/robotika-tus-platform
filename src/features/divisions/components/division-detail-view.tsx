"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ListChecks, Pencil, Users } from "lucide-react";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { divisionsStore, eventsStore, membersStore, programsStore, tasksStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/utils";
import { DivisionFormDialog } from "./division-form-dialog";

export function DivisionDetailView({ id }: { id: string }) {
  const { role } = useMockSession();
  const [divisions, setDivisions] = divisionsStore.useStore();
  const [members] = membersStore.useStore();
  const [events] = eventsStore.useStore();
  const [programs] = programsStore.useStore();
  const [tasks] = tasksStore.useStore();
  const [editOpen, setEditOpen] = React.useState(false);

  if (!can(role, "divisions.read")) {
    return (
      <>
        <PageHeader title="Division" />
        <PermissionRestricted />
      </>
    );
  }

  const division = divisions.find((d) => d.id === id || d.slug === id);
  if (!division) {
    return (
      <div className="space-y-4">
        <PageHeader title="Division not found" />
        <EmptyState
          title="Division not found"
          description="This division does not exist in the current configuration."
          action={{ label: "Back to divisions", href: "/portal/divisions" }}
        />
      </div>
    );
  }

  const divMembers = members.filter((m) => m.divisionId === division.id);
  const divEvents = events.filter((e) => e.division === division.name);
  const divPrograms = programs.filter((p) => p.division === division.name || p.division === null);
  const divTasks = tasks.filter((t) => t.division === division.name);
  const completedTasks = divTasks.filter((t) => t.status === "completed").length;
  const pct = divTasks.length > 0 ? Math.round((completedTasks / divTasks.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${division.code} · Division`}
        title={division.name}
        description={division.description}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/divisions">
                <ArrowLeft /> Back
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit division
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Coordinator" value={division.coordinator} caption="current period" />
        <StatCard label="Members" value={divMembers.length} caption="assigned" icon={Users} />
        <StatCard label="Division events" value={divEvents.length} caption="scheduled & past" icon={CalendarDays} />
        <StatCard label="Task completion" value={`${pct}%`} caption={`${completedTasks} of ${divTasks.length} tasks`} icon={ListChecks} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Division members" description={`${divMembers.length} members`} flush className="lg:col-span-2">
          {divMembers.length === 0 ? (
            <div className="p-4">
              <EmptyState compact title="No members assigned" description="Assign members from Member Management." />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {divMembers.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div>
                    <Link href={`/portal/members/${m.id}`} className="font-bold hover:text-signal-600">
                      {m.fullName}
                    </Link>
                    <p className="text-xs text-muted">
                      {m.position} · {m.nim}
                    </p>
                  </div>
                  <StatusBadge status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Responsibilities & expertise">
          <ul className="space-y-1.5 text-[13px]">
            {division.responsibilities.map((r) => (
              <li key={r} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1 shrink-0 bg-signal-600" />
                {r}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
            {division.expertise.map((e) => (
              <Badge key={e} tone="neutral">
                {e}
              </Badge>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Division activities" flush action={{ label: "All events", href: "/portal/events" }}>
          {divEvents.length === 0 ? (
            <div className="p-4">
              <EmptyState compact title="No division-specific events" description="Create an event assigned to this division." />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {divEvents.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div>
                    <Link href={`/portal/events/${e.id}`} className="font-bold hover:text-signal-600">
                      {e.title}
                    </Link>
                    <p className="tabular text-xs text-muted">
                      {formatDateTime(e.startsAt)} · {e.location}
                    </p>
                  </div>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Programs & performance" flush action={{ label: "All programs", href: "/portal/tasks" }}>
          <ul className="divide-y divide-line">
            {divPrograms.map((p) => {
              const pTasks = tasks.filter((t) => t.programId === p.id);
              const pDone = pTasks.filter((t) => t.status === "completed").length;
              const pPct = pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : 0;
              return (
                <li key={p.id} className="space-y-1.5 px-4 py-3">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-bold">{p.name}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <Progress value={pPct} label={p.name} />
                  <p className="text-xs text-muted">
                    PIC: {p.pic} · {pDone}/{pTasks.length} tasks done
                  </p>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <DivisionFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initial={division}
        nextSortOrder={divisions.length + 1}
        onSave={(updated) => setDivisions((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))}
      />
    </div>
  );
}
