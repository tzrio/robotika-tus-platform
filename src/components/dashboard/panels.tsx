"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { NewEventDialog } from "@/features/events/components/new-event-dialog";
import { sortEventsByDate } from "@/features/events/service";
import { cn, formatDate, formatDateTime, formatRupiah } from "@/lib/utils";
import type { ActivityLogEntry, Announcement, ApprovalItem, OrgEvent, TaskItem } from "@/types";

/** Standard dashboard panel: titled card with optional link action. */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  flush,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode | { label: string; href: string };
  children: React.ReactNode;
  className?: string;
  /** Remove body padding (lists / tables that bring their own). */
  flush?: boolean;
}) {
  const actionNode =
    action && typeof action === "object" && "href" in action ? (
      <Link
        href={action.href}
        className="inline-flex shrink-0 items-center gap-1 text-xs font-bold hover:text-signal-600"
      >
        {action.label} <ArrowRight className="size-3.5" />
      </Link>
    ) : (
      (action as React.ReactNode)
    );
  return (
    <Card className={className}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {actionNode}
      </CardHeader>
      <CardContent className={cn(flush && "p-0")}>{children}</CardContent>
    </Card>
  );
}

/** Upcoming events with a working "New event" dialog (mock state; persists for the session only). */
export function UpcomingEventsPanel({
  initial,
  divisions,
  title = "Upcoming events",
  canCreate = true,
  limit = 5,
}: {
  initial: OrgEvent[];
  divisions: string[];
  title?: string;
  canCreate?: boolean;
  limit?: number;
}) {
  const [events, setEvents] = React.useState(initial);
  const list = sortEventsByDate(events).slice(0, limit);

  return (
    <Panel
      title={title}
      flush
      action={
        canCreate ? (
          <NewEventDialog divisions={divisions} onCreate={(e) => setEvents((prev) => [...prev, e])} />
        ) : (
          { label: "All events", href: "/portal/events" }
        )
      }
    >
      {list.length === 0 ? (
        <div className="p-4">
          <EmptyState compact title="No upcoming events" description="Create an event to see it here." />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((e) => (
            <li key={e.id} className="flex gap-3 px-4 py-3">
              <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-charcoal-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold">{e.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                  <span className="tabular">{formatDateTime(e.startsAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" /> {e.location}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <StatusBadge status={e.status} />
                <span className="text-[11px] text-muted">{e.division ?? "All divisions"}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const kindTone = { Letter: "info", Budget: "warn", "Event proposal": "signal", Document: "neutral" } as const;

/** Pending approvals; each item can be approved/rejected locally (mock). */
export function ApprovalsPanel({ items, title = "Pending approvals" }: { items: ApprovalItem[]; title?: string }) {
  const [list, setList] = React.useState(items);

  function decide(item: ApprovalItem, decision: "approved" | "rejected") {
    setList((prev) => prev.filter((i) => i.id !== item.id));
    toast[decision === "approved" ? "success" : "info"](`${item.title} ${decision}`, {
      description: "Mock action — not recorded anywhere.",
    });
  }

  return (
    <Panel
      title={title}
      description={`${list.length} waiting`}
      flush
      action={{ label: "Open", href: "/portal/documents" }}
    >
      {list.length === 0 ? (
        <div className="p-4">
          <EmptyState compact title="Nothing to approve" description="You are all caught up." />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((i) => (
            <li key={i.id} className="space-y-2 px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-bold">{i.title}</p>
                <Badge tone={kindTone[i.kind]}>{i.kind}</Badge>
              </div>
              <p className="text-xs text-muted">
                {i.requestedBy} · {formatDate(i.requestedAt)}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="dark" onClick={() => decide(i, "approved")}>
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => decide(i, "rejected")}>
                  Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function TaskListPanel({
  title,
  tasks,
  showAssignee,
  description,
}: {
  title: string;
  tasks: TaskItem[];
  showAssignee?: boolean;
  description?: string;
}) {
  return (
    <Panel title={title} description={description} flush action={{ label: "All tasks", href: "/portal/tasks" }}>
      {tasks.length === 0 ? (
        <div className="p-4">
          <EmptyState compact title="No tasks" description="Assigned tasks will appear here." />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{t.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {t.program} · due <span className="tabular">{formatDate(t.dueAt)}</span>
                  {showAssignee && t.assignee ? ` · ${t.assignee}` : ""}
                </p>
              </div>
              <StatusBadge status={t.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function AnnouncementsPanel({ items }: { items: Announcement[] }) {
  return (
    <Panel title="Announcements" flush>
      <ul className="divide-y divide-line">
        {items.map((a) => (
          <li key={a.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-bold">{a.title}</p>
              <time dateTime={a.publishedAt} className="label-mono shrink-0 !text-[10px] text-muted">
                {formatDate(a.publishedAt)}
              </time>
            </div>
            <p className="mt-1 text-xs text-muted">{a.body}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ActivityFeedPanel({ items, title = "Recent activity" }: { items: ActivityLogEntry[]; title?: string }) {
  return (
    <Panel title={title} flush>
      <ol className="divide-y divide-line">
        {items.map((a) => (
          <li key={a.id} className="flex gap-3 px-4 py-2.5">
            <span aria-hidden className="mt-1.5 size-1.5 shrink-0 bg-signal-600" />
            <div className="min-w-0 text-[13px]">
              <p>
                <span className="font-bold">{a.actor}</span> {a.action}
              </p>
              <p className="tabular text-xs text-muted">{formatDateTime(a.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function ProgramProgressPanel({ items }: { items: { name: string; progress: number; owner: string }[] }) {
  return (
    <Panel title="Program progress" description="Overall completion per program">
      <ul className="space-y-4">
        {items.map((p) => (
          <li key={p.name}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
              <span className="font-bold">{p.name}</span>
              <span className="tabular font-semibold">{p.progress}%</span>
            </div>
            <Progress value={p.progress} label={p.name} />
            <p className="mt-1 text-xs text-muted">{p.owner}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function TransactionsPanel({
  items,
}: {
  items: { id: string; date: string; description: string; amount: number; kind: "income" | "expense" }[];
}) {
  return (
    <Panel title="Recent transactions" flush action={{ label: "All transactions", href: "/portal/finance" }}>
      <ul className="divide-y divide-line">
        {items.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold">{t.description}</p>
              <p className="tabular text-xs text-muted">{formatDate(t.date)}</p>
            </div>
            <p
              className={cn(
                "tabular shrink-0 text-[13px] font-bold",
                t.kind === "expense" ? "text-signal-700" : "text-ok-700",
              )}
            >
              {t.kind === "expense" ? "−" : "+"}
              {formatRupiah(t.amount)}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function QuickActions({
  actions,
}: {
  actions: { label: string; href: string; icon: React.ComponentType<{ className?: string }> }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(({ label, href, icon: Icon }) => (
        <Button key={href + label} asChild variant="outline" size="sm">
          <Link href={href}>
            <Icon /> {label}
          </Link>
        </Button>
      ))}
    </div>
  );
}
