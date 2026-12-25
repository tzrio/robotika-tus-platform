"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink, Plus, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form-controls";
import { knowledgeStore, projectsStore } from "@/data/mock/phase3-stores";
import { membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, formatDateTime, formatRupiah, makeId } from "@/lib/utils";
import type { ProjectMilestone } from "@/types";
import { computeProjectProgress } from "../service";

export function ProjectDetailView({ id }: { id: string }) {
  const { role, persona } = useMockSession();
  const [projects, setProjects] = projectsStore.useStore();
  const [members] = membersStore.useStore();
  const [articles] = knowledgeStore.useStore();

  const [msTitle, setMsTitle] = React.useState("");
  const [msDue, setMsDue] = React.useState("2027-04-01");
  const [msPic, setMsPic] = React.useState("");
  const [selectedMemberId, setSelectedMemberId] = React.useState("");

  if (!can(role, "projects.read")) {
    return (
      <>
        <PageHeader title="Project workspace" />
        <PermissionRestricted />
      </>
    );
  }

  const project = projects.find((p) => p.id === id);
  if (!project) {
    return (
      <div className="space-y-4">
        <PageHeader title="Project not found" />
        <EmptyState title="Project not found" action={{ label: "Back to projects", href: "/portal/projects" }} />
      </div>
    );
  }

  const teamMembers = members.filter((m) => project.teamMemberIds.includes(m.id));
  const availableMembers = members.filter((m) => !project.teamMemberIds.includes(m.id));
  const linkedArticles = articles.filter((a) => a.projectId === project.id);

  function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!project || msTitle.trim().length < 3) {
      toast.error("Enter a milestone title");
      return;
    }
    const ms: ProjectMilestone = {
      id: makeId("ms"),
      title: msTitle.trim(),
      dueOn: msDue,
      pic: msPic.trim() || project.leaderName,
      status: "not_started",
      progress: 0,
      updatedAt: new Date().toISOString(),
    };
    const nextMilestones = [...project.milestones, ms];
    const nextProgress = computeProjectProgress(nextMilestones);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              milestones: nextMilestones,
              progress: nextProgress,
              activityLog: [{ id: makeId("act"), actor: persona.name, note: `Added milestone "${ms.title}"`, at: new Date().toISOString() }, ...p.activityLog],
            }
          : p,
      ),
    );
    setMsTitle("");
    setMsPic("");
    toast.success("Milestone added");
  }

  function toggleMilestoneComplete(msId: string) {
    if (!project) return;
    const nextMilestones = project.milestones.map((m) =>
      m.id === msId
        ? {
            ...m,
            status: m.status === "completed" ? ("in_progress" as const) : ("completed" as const),
            progress: m.status === "completed" ? 50 : 100,
            updatedAt: new Date().toISOString(),
          }
        : m,
    );
    const nextProgress = computeProjectProgress(nextMilestones);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              milestones: nextMilestones,
              progress: nextProgress,
              activityLog: [{ id: makeId("act"), actor: persona.name, note: `Updated milestone status (progress ${nextProgress}%)`, at: new Date().toISOString() }, ...p.activityLog],
            }
          : p,
      ),
    );
  }

  function addTeamMember() {
    if (!project || !selectedMemberId) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, teamMemberIds: [...p.teamMemberIds, selectedMemberId] } : p)),
    );
    setSelectedMemberId("");
    toast.success("Member added to project team");
  }

  function removeTeamMember(memberId: string) {
    if (!project) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, teamMemberIds: p.teamMemberIds.filter((id) => id !== memberId) } : p)),
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${project.category} · ${project.divisionName}`}
        title={project.name}
        description={project.description}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/portal/projects">
              <ArrowLeft /> Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Overview">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={project.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Priority</dt>
              <dd>
                <StatusBadge status={project.priority} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Leader</dt>
              <dd className="font-bold">{project.leaderName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Timeline</dt>
              <dd className="tabular font-semibold">
                {formatDate(project.startDate)} → {formatDate(project.targetDate)}
              </dd>
            </div>
            {project.budget ? (
              <div className="flex justify-between">
                <dt className="text-muted">Budget</dt>
                <dd className="tabular font-bold">{formatRupiah(project.budget)}</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-4 space-y-1.5 border-t border-line pt-4">
            <div className="flex justify-between text-xs">
              <span className="text-muted">Overall progress</span>
              <span className="tabular font-bold">{project.progress}%</span>
            </div>
            <Progress value={project.progress} label={project.name} />
          </div>
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-signal-600 hover:underline"
            >
              Open repository <ExternalLink className="size-3.5" />
            </a>
          )}
        </Panel>

        <Panel title="Milestones" description="Progress updates automatically from milestones" className="lg:col-span-2">
          <form onSubmit={addMilestone} className="mb-4 grid gap-2 sm:grid-cols-[1fr_140px_140px_auto]">
            <Input placeholder="New milestone title" value={msTitle} onChange={(e) => setMsTitle(e.target.value)} />
            <Input type="date" value={msDue} onChange={(e) => setMsDue(e.target.value)} />
            <Input placeholder="PIC" value={msPic} onChange={(e) => setMsPic(e.target.value)} />
            <Button type="submit" size="sm">
              <Plus /> Add
            </Button>
          </form>

          {project.milestones.length === 0 ? (
            <EmptyState compact title="No milestones yet" description="Add milestones to track engineering progress." />
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {project.milestones.map((m) => (
                <li key={m.id} className="flex flex-col gap-2 px-3 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-bold">{m.title}</p>
                    <p className="text-xs text-muted">
                      PIC: {m.pic} · Due <span className="tabular">{formatDate(m.dueOn)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.status} />
                    <Button size="sm" variant="outline" onClick={() => toggleMilestoneComplete(m.id)}>
                      <CheckCircle2 /> {m.status === "completed" ? "Reopen" : "Complete"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Team members" description="Linked to Member Management">
          <div className="mb-3 flex gap-2">
            <div className="flex-1">
              <Select value={selectedMemberId} onChange={(e) => setSelectedMemberId(e.target.value)}>
                <option value="">Add member to team…</option>
                {availableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.divisionName})
                  </option>
                ))}
              </Select>
            </div>
            <Button size="sm" disabled={!selectedMemberId} onClick={addTeamMember}>
              <UserPlus /> Add
            </Button>
          </div>
          <ul className="divide-y divide-line rounded-md border border-line">
            {teamMembers.map((m) => (
              <li key={m.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                <Link href={`/portal/members/${m.id}`} className="font-bold hover:text-signal-600">
                  {m.fullName} <span className="font-normal text-xs text-muted">· {m.divisionName}</span>
                </Link>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${m.fullName}`} onClick={() => removeTeamMember(m.id)}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Linked documentation & activity" flush>
          <div className="border-b border-line px-4 py-3">
            <p className="label-mono text-muted">Knowledge Base articles</p>
            {linkedArticles.length === 0 ? (
              <p className="mt-1 text-xs text-muted">No Knowledge Base articles linked yet.</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {linkedArticles.map((a) => (
                  <li key={a.id}>
                    <Link href={`/portal/knowledge/${a.id}`} className="text-[13px] font-bold text-signal-600 hover:underline">
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ul className="divide-y divide-line">
            {project.activityLog.map((act) => (
              <li key={act.id} className="px-4 py-2.5 text-xs">
                <span className="font-bold text-ink">{act.actor}</span> {act.note}
                <p className="tabular text-muted">{formatDateTime(act.at)}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
