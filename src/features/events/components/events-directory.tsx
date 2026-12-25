"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, FileEdit, MoreHorizontal, Pencil, Plus, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { PermissionRestricted } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { divisionsStore, eventsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/utils";
import type { EventStatus, OrgEvent } from "@/types";
import { EventFormDialog } from "./event-form-dialog";
import { EventsCalendar } from "./events-calendar";

export function EventsDirectory() {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [events, setEvents] = eventsStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [divisionFilter, setDivisionFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | EventStatus>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OrgEvent | null>(null);
  const [deleting, setDeleting] = React.useState<OrgEvent | null>(null);

  if (!can(role, "events.read")) {
    return (
      <>
        <PageHeader title="Events" />
        <PermissionRestricted />
      </>
    );
  }

  const divisionNames = divisions.map((d) => d.name);
  const filtered = events.filter((e) => {
    if (divisionFilter === "org" && e.division !== null) return false;
    if (divisionFilter !== "all" && divisionFilter !== "org" && e.division !== divisionFilter) return false;
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    return true;
  });

  const columns: Column<OrgEvent>[] = [
    {
      key: "title",
      header: "Event",
      accessor: (e) => e.title,
      sortable: true,
      cell: (e) => (
        <div>
          <p className="font-bold text-ink">{e.title}</p>
          <p className="text-xs text-muted">{e.location}</p>
        </div>
      ),
    },
    {
      key: "startsAt",
      header: "Schedule",
      accessor: (e) => e.startsAt,
      sortable: true,
      cell: (e) => <span className="tabular">{formatDateTime(e.startsAt)}</span>,
    },
    {
      key: "division",
      header: "Scope",
      accessor: (e) => e.division ?? "Organization-wide",
      sortable: true,
    },
    {
      key: "pic",
      header: "PIC",
      accessor: (e) => e.pic,
      sortable: true,
    },
    {
      key: "status",
      header: "Status",
      accessor: (e) => e.status,
      sortable: true,
      cell: (e) => <StatusBadge status={e.status} />,
    },
  ];

  function handleSave(event: OrgEvent, isEdit: boolean) {
    setEvents((prev) => (isEdit ? prev.map((e) => (e.id === event.id ? event : e)) : [event, ...prev]));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Operations · Period ${period.name}`}
        title="Event management"
        description="Plan events, assign PICs, manage participants and keep documentation."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Create event
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total events" value={events.length} caption={`period ${period.name}`} icon={CalendarDays} />
        <StatCard label="Planned" value={events.filter((e) => e.status === "planned").length} caption="upcoming" icon={CalendarDays} />
        <StatCard label="Drafts" value={events.filter((e) => e.status === "draft").length} caption="in preparation" icon={FileEdit} />
        <StatCard label="Completed" value={events.filter((e) => e.status === "completed").length} caption="finished" icon={CheckCircle2} />
      </div>

      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">Event list</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <DataTable
            caption="Events list"
            data={filtered}
            columns={columns}
            getRowId={(e) => e.id}
            searchPlaceholder="Search title, location, PIC…"
            onRowClick={(e) => router.push(`/portal/events/${e.id}`)}
            emptyTitle="No events match your filters"
            filters={
              <div className="flex flex-wrap gap-2">
                <div className="w-44">
                  <Select aria-label="Filter by division" value={divisionFilter} onChange={(e) => setDivisionFilter(e.target.value)}>
                    <option value="all">All scopes</option>
                    <option value="org">Organization-wide</option>
                    {divisionNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-36">
                  <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | EventStatus)}>
                    <option value="all">All statuses</option>
                    <option value="draft">Draft</option>
                    <option value="planned">Planned</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </Select>
                </div>
              </div>
            }
            rowActions={(e) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${e.title}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => router.push(`/portal/events/${e.id}`)}>
                    <Eye /> View details
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setEditing(e);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil /> Edit event
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onClick={() => setDeleting(e)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
        </TabsContent>

        <TabsContent value="calendar">
          <EventsCalendar events={filtered} />
        </TabsContent>
      </Tabs>

      <EventFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        divisions={divisionNames}
        periodId={period.id}
        initial={editing}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete event?"
        description={deleting ? `Remove "${deleting.title}" from the mock event list?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setEvents((prev) => prev.filter((e) => e.id !== deleting.id));
          toast.success("Event deleted", { description: deleting.title });
        }}
      />
    </div>
  );
}
