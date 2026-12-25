"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Building2, ListChecks, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form-controls";
import { divisionsStore, membersStore, programsStore, tasksStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import type { Division } from "@/types";
import { DivisionFormDialog } from "./division-form-dialog";

export function DivisionsDirectory() {
  const { role, period } = useMockSession();
  const [divisions, setDivisions] = divisionsStore.useStore();
  const [members] = membersStore.useStore();
  const [programs] = programsStore.useStore();
  const [tasks] = tasksStore.useStore();

  const [query, setQuery] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Division | null>(null);
  const [deleting, setDeleting] = React.useState<Division | null>(null);

  if (!can(role, "divisions.read")) {
    return (
      <>
        <PageHeader title="Divisions" />
        <PermissionRestricted />
      </>
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = divisions.filter(
    (d) => !q || `${d.name} ${d.code} ${d.tagline} ${d.coordinator}`.toLowerCase().includes(q),
  );

  function handleSave(div: Division, isEdit: boolean) {
    setDivisions((prev) => (isEdit ? prev.map((d) => (d.id === div.id ? div : d)) : [...prev, div]));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Organization · Period ${period.name}`}
        title="Division management"
        description="Configurable divisions, coordinators, members and operational performance."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> New division
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Configured divisions" value={divisions.length} caption="data-driven" icon={Building2} />
        <StatCard
          label="Active members"
          value={members.filter((m) => m.status === "active").length}
          caption="across all divisions"
          icon={Users}
        />
        <StatCard label="Active programs" value={programs.filter((p) => p.status === "active").length} caption={`period ${period.name}`} icon={ListChecks} />
      </div>

      <div className="max-w-xs">
        <Input
          type="search"
          aria-label="Search divisions"
          placeholder="Search division or coordinator…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No divisions found" description="Try another search term or create a new division." compact />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((d) => {
            const divMembers = members.filter((m) => m.divisionId === d.id && m.status === "active");
            const divTasks = tasks.filter((t) => t.division === d.name);
            const doneTasks = divTasks.filter((t) => t.status === "completed").length;
            const pct = divTasks.length > 0 ? Math.round((doneTasks / divTasks.length) * 100) : 0;

            return (
              <div key={d.id} className="flex flex-col rounded-lg border border-line bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="label-mono text-signal-600">{d.code}</p>
                    <h2 className="mt-1 font-display text-lg font-extrabold">{d.name}</h2>
                    <p className="text-xs text-muted">{d.tagline}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${d.name}`}
                      onClick={() => {
                        setEditing(d);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${d.name}`}
                      onClick={() => setDeleting(d)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-[13px] text-muted">{d.description}</p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-xs">
                  <div>
                    <p className="label-mono text-muted">Coordinator</p>
                    <p className="mt-0.5 font-bold text-ink">{d.coordinator}</p>
                  </div>
                  <div>
                    <p className="label-mono text-muted">Active members</p>
                    <p className="tabular mt-0.5 font-bold text-ink">{divMembers.length}</p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Task completion</span>
                    <span className="tabular font-semibold">
                      {doneTasks}/{divTasks.length} ({pct}%)
                    </span>
                  </div>
                  <Progress value={pct} label={`${d.name} task completion`} />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1">
                    {d.expertise.slice(0, 3).map((e) => (
                      <Badge key={e} tone="outline">
                        {e}
                      </Badge>
                    ))}
                  </div>
                  <Link
                    href={`/portal/divisions/${d.id}`}
                    className="inline-flex items-center gap-1 text-[13px] font-bold hover:text-signal-600"
                  >
                    Open division <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DivisionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        nextSortOrder={divisions.length + 1}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete division?"
        description={
          deleting
            ? `Remove ${deleting.name} (${deleting.code}) from the mock configuration? Existing members will keep their history.`
            : ""
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setDivisions((prev) => prev.filter((d) => d.id !== deleting.id));
          toast.success("Division removed", { description: deleting.name });
        }}
      />
    </div>
  );
}
