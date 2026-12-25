"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Cpu, Eye, FolderKanban, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { projectCategories } from "@/data/mock/phase3-seed";
import { projectsStore } from "@/data/mock/phase3-stores";
import { divisionsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, formatRupiah, makeId } from "@/lib/utils";
import type { ProjectStatus, RoboticsProject } from "@/types";
import { projectSchema, type ProjectFormValues } from "../schemas";

export function ProjectsDirectory() {
  const router = useRouter();
  const { role, persona, period } = useMockSession();
  const [projects, setProjects] = projectsStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [members] = membersStore.useStore();

  const [divFilter, setDivFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | ProjectStatus>("all");
  const [catFilter, setCatFilter] = React.useState("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RoboticsProject | null>(null);
  const [deleting, setDeleting] = React.useState<RoboticsProject | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema) as never,
    defaultValues: {
      name: "",
      description: "",
      category: projectCategories[0],
      divisionId: "",
      leaderMemberId: members[0]?.id ?? "",
      startDate: "2027-01-10",
      targetDate: "2027-06-01",
      status: "planning",
      priority: "medium",
      budget: 0,
      repoUrl: "",
    },
  });

  React.useEffect(() => {
    if (formOpen) {
      reset(
        editing
          ? {
              name: editing.name,
              description: editing.description,
              category: editing.category,
              divisionId: editing.divisionId ?? "",
              leaderMemberId: editing.leaderMemberId,
              startDate: editing.startDate,
              targetDate: editing.targetDate,
              status: editing.status,
              priority: editing.priority,
              budget: editing.budget ?? 0,
              repoUrl: editing.repoUrl ?? "",
            }
          : {
              name: "",
              description: "",
              category: projectCategories[0],
              divisionId: "",
              leaderMemberId: members[0]?.id ?? "",
              startDate: "2027-01-10",
              targetDate: "2027-06-01",
              status: "planning",
              priority: "medium",
              budget: 0,
              repoUrl: "",
            },
      );
    }
  }, [formOpen, editing, members, reset]);

  if (!can(role, "projects.read")) {
    return (
      <>
        <PageHeader title="Robotics Projects" />
        <PermissionRestricted />
      </>
    );
  }

  const filtered = projects.filter((p) => {
    if (divFilter !== "all" && p.divisionId !== divFilter) return false;
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (catFilter !== "all" && p.category !== catFilter) return false;
    return true;
  });

  function onSubmit(values: ProjectFormValues) {
    const div = divisions.find((d) => d.id === values.divisionId);
    const leader = members.find((m) => m.id === values.leaderMemberId);
    const now = new Date().toISOString();

    if (editing) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === editing.id
            ? {
                ...p,
                name: values.name.trim(),
                description: values.description.trim(),
                category: values.category,
                divisionId: values.divisionId || null,
                divisionName: div?.name ?? "Cross-Division",
                leaderMemberId: values.leaderMemberId,
                leaderName: leader?.fullName ?? p.leaderName,
                startDate: values.startDate,
                targetDate: values.targetDate,
                status: values.status,
                priority: values.priority,
                budget: values.budget || undefined,
                repoUrl: values.repoUrl?.trim() || undefined,
              }
            : p,
        ),
      );
      toast.success("Project updated");
    } else {
      const created: RoboticsProject = {
        id: makeId("prj"),
        periodId: period.id,
        name: values.name.trim(),
        description: values.description.trim(),
        category: values.category,
        divisionId: values.divisionId || null,
        divisionName: div?.name ?? "Cross-Division",
        leaderMemberId: values.leaderMemberId,
        leaderName: leader?.fullName ?? "Unassigned",
        teamMemberIds: values.leaderMemberId ? [values.leaderMemberId] : [],
        startDate: values.startDate,
        targetDate: values.targetDate,
        status: values.status,
        progress: 0,
        priority: values.priority,
        budget: values.budget || undefined,
        repoUrl: values.repoUrl?.trim() || undefined,
        milestones: [],
        activityLog: [{ id: makeId("act"), actor: persona.name, note: "Created project", at: now }],
      };
      setProjects((prev) => [created, ...prev]);
      toast.success("Project created", { description: created.name });
    }
    setFormOpen(false);
  }

  const columns: Column<RoboticsProject>[] = [
    {
      key: "name",
      header: "Project",
      accessor: (p) => p.name,
      sortable: true,
      cell: (p) => (
        <div>
          <p className="font-bold text-ink">{p.name}</p>
          <p className="text-xs text-muted">
            {p.category} · Lead: {p.leaderName}
          </p>
        </div>
      ),
    },
    { key: "division", header: "Division", accessor: (p) => p.divisionName, sortable: true, cell: (p) => <Badge tone="neutral">{p.divisionName}</Badge> },
    {
      key: "progress",
      header: "Progress",
      accessor: (p) => p.progress,
      sortable: true,
      cell: (p) => (
        <div className="flex items-center gap-2">
          <Progress value={p.progress} className="w-16" label={p.name} />
          <span className="tabular text-xs font-semibold">{p.progress}%</span>
        </div>
      ),
    },
    { key: "targetDate", header: "Target", accessor: (p) => p.targetDate, sortable: true, cell: (p) => <span className="tabular">{formatDate(p.targetDate)}</span> },
    { key: "status", header: "Status", accessor: (p) => p.status, sortable: true, cell: (p) => <StatusBadge status={p.status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Engineering · Period ${period.name}`}
        title="Robotics projects"
        description="Manage competition builds, R&D platforms, internal kits, milestones and technical documentation."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> New project
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total projects" value={projects.length} caption={`period ${period.name}`} icon={Cpu} />
        <StatCard label="Active" value={projects.filter((p) => p.status === "active").length} caption="in development" icon={FolderKanban} />
        <StatCard label="Planning" value={projects.filter((p) => p.status === "planning").length} caption="scoping" icon={Pencil} />
        <StatCard label="Completed" value={projects.filter((p) => p.status === "completed").length} caption="delivered" icon={CheckCircle2} />
      </div>

      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">List view</TabsTrigger>
          <TabsTrigger value="cards">Card view</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <DataTable
            caption="Robotics projects"
            data={filtered}
            columns={columns}
            getRowId={(p) => p.id}
            searchPlaceholder="Search project, category, leader…"
            onRowClick={(p) => router.push(`/portal/projects/${p.id}`)}
            emptyTitle="No projects match your filters"
            filters={
              <div className="flex flex-wrap gap-2">
                <div className="w-36">
                  <Select aria-label="Filter by division" value={divFilter} onChange={(e) => setDivFilter(e.target.value)}>
                    <option value="all">All divisions</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-36">
                  <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | ProjectStatus)}>
                    <option value="all">All statuses</option>
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </Select>
                </div>
                <div className="w-40">
                  <Select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                    <option value="all">All categories</option>
                    {projectCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            }
            rowActions={(p) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => router.push(`/portal/projects/${p.id}`)}>
                    <Eye /> Open workspace
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil /> Edit project
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onClick={() => setDeleting(p)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
        </TabsContent>

        <TabsContent value="cards">
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((p) => (
              <div
                key={p.id}
                onClick={() => router.push(`/portal/projects/${p.id}`)}
                className="cursor-pointer rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="neutral">{p.category}</Badge>
                  <StatusBadge status={p.status} />
                </div>
                <h3 className="mt-3 font-display text-base font-extrabold">{p.name}</h3>
                <p className="mt-1 line-clamp-2 text-[13px] text-muted">{p.description}</p>
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Lead: {p.leaderName}</span>
                    <span className="tabular font-semibold">{p.progress}%</span>
                  </div>
                  <Progress value={p.progress} label={p.name} />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span>{p.divisionName}</span>
                  <span>{p.budget ? formatRupiah(p.budget) : `Target: ${formatDate(p.targetDate)}`}</span>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent title={editing ? "Edit project" : "Create robotics project"} size="lg">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <Field label="Project name" htmlFor="pr-name" required error={errors.name?.message}>
                <Input id="pr-name" invalid={!!errors.name} {...register("name")} />
              </Field>
              <Field label="Description" htmlFor="pr-desc" required error={errors.description?.message}>
                <Textarea id="pr-desc" invalid={!!errors.description} {...register("description")} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="pr-cat" required>
                  <Select id="pr-cat" {...register("category")}>
                    {projectCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Division" htmlFor="pr-div">
                  <Select id="pr-div" {...register("divisionId")}>
                    <option value="">Cross-Division</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Project leader" htmlFor="pr-lead" required error={errors.leaderMemberId?.message}>
                  <Select id="pr-lead" {...register("leaderMemberId")}>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.divisionName})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Status" htmlFor="pr-status">
                  <Select id="pr-status" {...register("status")}>
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </Select>
                </Field>
                <Field label="Start date" htmlFor="pr-start" required error={errors.startDate?.message}>
                  <Input id="pr-start" type="date" {...register("startDate")} />
                </Field>
                <Field label="Target completion" htmlFor="pr-target" required error={errors.targetDate?.message}>
                  <Input id="pr-target" type="date" {...register("targetDate")} />
                </Field>
                <Field label="Priority" htmlFor="pr-prio">
                  <Select id="pr-prio" {...register("priority")}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </Select>
                </Field>
                <Field label="Estimated budget (IDR, optional)" htmlFor="pr-budget">
                  <Input id="pr-budget" type="number" {...register("budget")} />
                </Field>
              </div>
              <Field label="Repository URL (optional)" htmlFor="pr-repo">
                <Input id="pr-repo" placeholder="https://github.com/..." {...register("repoUrl")} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {editing ? "Save changes" : "Create project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete project?"
        description={deleting ? `Remove "${deleting.name}" from the mock project list?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setProjects((prev) => prev.filter((p) => p.id !== deleting.id));
          toast.success("Project deleted");
        }}
      />
    </div>
  );
}
