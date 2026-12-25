"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, FolderKanban, ListChecks, MoreHorizontal, Pencil, Plus, Trash2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { divisionsStore, programsStore, tasksStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate } from "@/lib/utils";
import type { Program, TaskItem, TaskStatus } from "@/types";
import { computeProgramProgress } from "../service";
import { ProgramFormDialog, TaskFormDialog } from "./task-program-dialogs";

export function TasksAndProgramsView() {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [programs, setPrograms] = programsStore.useStore();
  const [tasks, setTasks] = tasksStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [programFilter, setProgramFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | TaskStatus>("all");

  const [progDialogOpen, setProgDialogOpen] = React.useState(false);
  const [editingProg, setEditingProg] = React.useState<Program | null>(null);
  const [deletingProg, setDeletingProg] = React.useState<Program | null>(null);

  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskItem | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<TaskItem | null>(null);

  if (!can(role, "tasks.read")) {
    return (
      <>
        <PageHeader title="Tasks & Programs" />
        <PermissionRestricted />
      </>
    );
  }

  const divisionNames = divisions.map((d) => d.name);
  const filteredTasks = tasks.filter((t) => {
    if (programFilter !== "all" && t.programId !== programFilter) return false;
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    return true;
  });

  const taskColumns: Column<TaskItem>[] = [
    {
      key: "title",
      header: "Task",
      accessor: (t) => t.title,
      sortable: true,
      cell: (t) => (
        <div>
          <p className="font-bold text-ink">{t.title}</p>
          <p className="text-xs text-muted">{t.program}</p>
        </div>
      ),
    },
    { key: "assignee", header: "Assignee", accessor: (t) => t.assignee ?? "—", sortable: true },
    { key: "division", header: "Division", accessor: (t) => t.division ?? "All", sortable: true },
    {
      key: "dueAt",
      header: "Deadline",
      accessor: (t) => t.dueAt,
      sortable: true,
      cell: (t) => <span className="tabular">{formatDate(t.dueAt)}</span>,
    },
    {
      key: "status",
      header: "Status",
      accessor: (t) => t.status,
      sortable: true,
      cell: (t) => <StatusBadge status={t.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Operations · Period ${period.name}`}
        title="Tasks & programs"
        description="Manage organizational programs, assign tasks, track submissions and review revisions."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingProg(null);
                setProgDialogOpen(true);
              }}
            >
              <Plus /> New program
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setTaskDialogOpen(true);
              }}
            >
              <Plus /> Assign task
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Programs" value={programs.length} caption={`period ${period.name}`} icon={FolderKanban} />
        <StatCard label="Total tasks" value={tasks.length} caption="across all programs" icon={ListChecks} />
        <StatCard
          label="Needs review"
          value={tasks.filter((t) => t.status === "submitted" || t.status === "under_review").length}
          caption="submitted / under review"
          icon={AlertCircle}
        />
        <StatCard
          label="Completed"
          value={tasks.filter((t) => t.status === "completed").length}
          caption="finished tasks"
          icon={CheckCircle2}
        />
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
          <TabsTrigger value="programs">Programs ({programs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks">
          <DataTable
            caption="Tasks directory"
            data={filteredTasks}
            columns={taskColumns}
            getRowId={(t) => t.id}
            searchPlaceholder="Search task, program, assignee…"
            onRowClick={(t) => router.push(`/portal/tasks/${t.id}`)}
            emptyTitle="No tasks match the filters"
            filters={
              <div className="flex flex-wrap gap-2">
                <div className="w-48">
                  <Select aria-label="Filter by program" value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}>
                    <option value="all">All programs</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-44">
                  <Select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as "all" | TaskStatus)}
                  >
                    <option value="all">All statuses</option>
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under Review</option>
                    <option value="revision_required">Revision Required</option>
                    <option value="completed">Completed</option>
                  </Select>
                </div>
              </div>
            }
            rowActions={(t) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${t.title}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => router.push(`/portal/tasks/${t.id}`)}>
                    <Eye /> Open task & review
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setEditingTask(t);
                      setTaskDialogOpen(true);
                    }}
                  >
                    <Pencil /> Edit task
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onClick={() => setDeletingTask(t)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
        </TabsContent>

        <TabsContent value="programs">
          {programs.length === 0 ? (
            <EmptyState title="No programs yet" description="Create a program to organize tasks." compact />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {programs.map((p) => {
                const progStats = computeProgramProgress(p.id, tasks);
                return (
                  <div key={p.id} className="rounded-lg border border-line bg-surface p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={p.status} />
                          <span className="text-xs text-muted">{p.division ?? "Organization-wide"}</span>
                        </div>
                        <h3 className="mt-2 font-display text-base font-extrabold">{p.name}</h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${p.name}`}
                          onClick={() => {
                            setEditingProg(p);
                            setProgDialogOpen(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setDeletingProg(p)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-[13px] text-muted">{p.description}</p>
                    <div className="mt-4 space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted">PIC: {p.pic}</span>
                        <span className="tabular font-semibold">
                          {progStats.done}/{progStats.total} tasks ({progStats.percent}%)
                        </span>
                      </div>
                      <Progress value={progStats.percent} label={p.name} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ProgramFormDialog
        open={progDialogOpen}
        onOpenChange={setProgDialogOpen}
        divisions={divisionNames}
        periodId={period.id}
        initial={editingProg}
        onSave={(saved, isEdit) =>
          setPrograms((prev) => (isEdit ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]))
        }
      />

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        programs={programs}
        divisions={divisionNames}
        initial={editingTask}
        onSave={(saved, isEdit) =>
          setTasks((prev) => (isEdit ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev]))
        }
      />

      <ConfirmDialog
        open={Boolean(deletingProg)}
        onOpenChange={(open) => !open && setDeletingProg(null)}
        title="Delete program?"
        description={deletingProg ? `Remove "${deletingProg.name}" from the mock program list?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deletingProg) return;
          setPrograms((prev) => prev.filter((p) => p.id !== deletingProg.id));
          toast.success("Program deleted");
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => !open && setDeletingTask(null)}
        title="Delete task?"
        description={deletingTask ? `Remove "${deletingTask.title}" from the mock task list?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deletingTask) return;
          setTasks((prev) => prev.filter((t) => t.id !== deletingTask.id));
          toast.success("Task deleted");
        }}
      />
    </div>
  );
}
