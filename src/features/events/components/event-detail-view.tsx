"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, ExternalLink, FileText, MapPin, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { divisionsStore, eventsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { EventDocItem, EventParticipant } from "@/types";
import { EventFormDialog } from "./event-form-dialog";

export function EventDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [events, setEvents] = eventsStore.useStore();
  const [members] = membersStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [selectedMemberId, setSelectedMemberId] = React.useState("");
  const [participantRole, setParticipantRole] = React.useState<EventParticipant["role"]>("Participant");
  const [docTitle, setDocTitle] = React.useState("");
  const [docUrl, setDocUrl] = React.useState("");
  const [docType, setDocType] = React.useState<EventDocItem["type"]>("Minutes");

  if (!can(role, "events.read")) {
    return (
      <>
        <PageHeader title="Event details" />
        <PermissionRestricted />
      </>
    );
  }

  const event = events.find((e) => e.id === id);
  if (!event) {
    return (
      <div className="space-y-4">
        <PageHeader title="Event not found" />
        <EmptyState
          title="Event not found"
          description="This event may have been deleted."
          action={{ label: "Back to events", href: "/portal/events" }}
        />
      </div>
    );
  }

  const availableMembers = members.filter((m) => !event.participants.some((p) => p.memberId === m.id));

  function addParticipant() {
    if (!event || !selectedMemberId) return;
    const member = members.find((m) => m.id === selectedMemberId);
    if (!member) return;
    const next: EventParticipant = {
      memberId: member.id,
      memberName: member.fullName,
      divisionName: member.divisionName,
      role: participantRole,
    };
    setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, participants: [...e.participants, next] } : e)));
    setSelectedMemberId("");
    toast.success("Participant added", { description: member.fullName });
  }

  function removeParticipant(memberId: string) {
    if (!event) return;
    setEvents((prev) =>
      prev.map((e) => (e.id === event.id ? { ...e, participants: e.participants.filter((p) => p.memberId !== memberId) } : e)),
    );
    toast.info("Participant removed");
  }

  function addDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!event || docTitle.trim().length < 2) {
      toast.error("Enter a documentation title");
      return;
    }
    const item: EventDocItem = {
      id: `doc-${Date.now()}`,
      title: docTitle.trim(),
      url: docUrl.trim() || "https://docs.robotika-tus.example/placeholder",
      type: docType,
      addedAt: new Date().toISOString(),
    };
    setEvents((prev) => prev.map((ev) => (ev.id === event.id ? { ...ev, documentation: [...ev.documentation, item] } : ev)));
    setDocTitle("");
    setDocUrl("");
    toast.success("Documentation added");
  }

  function removeDoc(docId: string) {
    if (!event) return;
    setEvents((prev) =>
      prev.map((ev) => (ev.id === event.id ? { ...ev, documentation: ev.documentation.filter((d) => d.id !== docId) } : ev)),
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={event.division ? `${event.division} · Event` : "Organization-wide · Event"}
        title={event.title}
        description={event.description || "No description provided."}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/events">
                <ArrowLeft /> Back
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Event details">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={event.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <CalendarClock className="size-3.5" /> Starts
              </dt>
              <dd className="tabular font-semibold">{formatDateTime(event.startsAt)}</dd>
            </div>
            {event.endsAt && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Ends</dt>
                <dd className="tabular font-semibold">{formatDateTime(event.endsAt)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <MapPin className="size-3.5" /> Location
              </dt>
              <dd className="font-semibold">{event.location}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">PIC</dt>
              <dd className="font-semibold">{event.pic}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Scope</dt>
              <dd className="font-semibold">{event.division ?? "Organization-wide"}</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-line pt-4">
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href={`/portal/attendance?event=${event.id}`}>Open attendance for this event</Link>
            </Button>
          </div>
        </Panel>

        <Panel title="Participants" description={`${event.participants.length} registered`} className="lg:col-span-2">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <Select
                aria-label="Select member to add"
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
              >
                <option value="">Select member to add…</option>
                {availableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.divisionName})
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:w-36">
              <Select
                aria-label="Participant role"
                value={participantRole}
                onChange={(e) => setParticipantRole(e.target.value as EventParticipant["role"])}
              >
                <option value="Participant">Participant</option>
                <option value="Committee">Committee</option>
                <option value="Speaker">Speaker</option>
              </Select>
            </div>
            <Button type="button" size="sm" disabled={!selectedMemberId} onClick={addParticipant}>
              <UserPlus /> Add
            </Button>
          </div>

          {event.participants.length === 0 ? (
            <EmptyState compact title="No participants yet" description="Add members using the selector above." />
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {event.participants.map((p) => (
                <li key={p.memberId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13px]">
                  <div>
                    <Link href={`/portal/members/${p.memberId}`} className="font-bold hover:text-signal-600">
                      {p.memberName}
                    </Link>
                    <p className="text-xs text-muted">{p.divisionName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{p.role}</Badge>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${p.memberName}`}
                      onClick={() => removeParticipant(p.memberId)}
                    >
                      <X />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Documentation" description="Minutes, slides, photos and reports for this event">
        <form onSubmit={addDoc} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_140px_auto]">
          <Input
            aria-label="Documentation title"
            placeholder="Title (e.g. Meeting minutes)"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
          />
          <Input
            aria-label="Documentation URL"
            placeholder="Link (optional in mock mode)"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
          />
          <Select aria-label="Documentation type" value={docType} onChange={(e) => setDocType(e.target.value as EventDocItem["type"])}>
            <option value="Minutes">Minutes</option>
            <option value="Slides">Slides</option>
            <option value="Photos">Photos</option>
            <option value="Report">Report</option>
          </Select>
          <Button type="submit" size="sm">
            <Plus /> Add
          </Button>
        </form>

        {event.documentation.length === 0 ? (
          <EmptyState compact title="No documentation attached" description="Add links to minutes, photos or reports." />
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line">
            {event.documentation.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="size-4 shrink-0 text-muted" />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{d.title}</p>
                    <p className="text-xs text-muted">
                      {d.type} · added {formatDate(d.addedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button asChild variant="ghost" size="icon-sm">
                    <a href={d.url} target="_blank" rel="noreferrer" aria-label={`Open ${d.title}`}>
                      <ExternalLink />
                    </a>
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${d.title}`} onClick={() => removeDoc(d.id)}>
                    <X />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <EventFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        divisions={divisions.map((d) => d.name)}
        periodId={period.id}
        initial={event}
        onSave={(updated) => setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete event?"
        description={`Remove "${event.title}" from the mock event list?`}
        confirmLabel="Delete"
        onConfirm={() => {
          setEvents((prev) => prev.filter((e) => e.id !== event.id));
          toast.success("Event deleted");
          router.push("/portal/events");
        }}
      />
    </div>
  );
}
