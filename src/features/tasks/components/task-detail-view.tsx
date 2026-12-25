"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, ExternalLink, Pencil, RotateCcw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { divisionsStore, programsStore, tasksStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { submissionSchema, type SubmissionFormValues } from "../schemas";
import { reviewTaskSubmission, submitTaskWork } from "../service";
import { TaskFormDialog } from "./task-program-dialogs";

export function TaskDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { role, persona } = useMockSession();
  const [tasks, setTasks] = tasksStore.useStore();
  const [programs] = programsStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [reviewNote, setReviewNote] = React.useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmissionFormValues>({
    resolver: zodResolver(submissionSchema),
    defaultValues: { content: "", link: "" },
  });

  if (!can(role, "tasks.read")) {
    return (
      <>
        <PageHeader title="Task details" />
        <PermissionRestricted />
      </>
    );
  }

  const task = tasks.find((t) => t.id === id);
  if (!task) {
    return (
      <div className="space-y-4">
        <PageHeader title="Task not found" />
        <EmptyState
          title="Task not found"
          description="This task may have been removed."
          action={{ label: "Back to tasks", href: "/portal/tasks" }}
        />
      </div>
    );
  }

  function onSubmitWork(values: SubmissionFormValues) {
    if (!task) return;
    const updated = submitTaskWork(task, values, persona.name);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    reset();
    toast.success("Work submitted for review");
  }

  function handleReview(decision: "approved" | "revision_required") {
    if (!task) return;
    const updated = reviewTaskSubmission(task, decision, persona.name, reviewNote);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setReviewNote("");
    toast[decision === "approved" ? "success" : "info"](
      decision === "approved" ? "Task approved and completed" : "Revision requested",
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={task.program}
        title={task.title}
        description={task.description || "No description provided."}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/tasks">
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
        <Panel title="Task metadata">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={task.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Priority</dt>
              <dd>
                <StatusBadge status={task.priority ?? "medium"} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Assignee</dt>
              <dd className="font-semibold">{task.assignee ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Division</dt>
              <dd className="font-semibold">{task.division ?? "All divisions"}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Deadline</dt>
              <dd className="tabular font-semibold">{formatDate(task.dueAt)}</dd>
            </div>
          </dl>
        </Panel>

        <div className="space-y-4 lg:col-span-2">
          <Panel title="Submit work" description="Submitting moves the task status to Submitted for review.">
            <form onSubmit={handleSubmit(onSubmitWork)} noValidate className="space-y-3">
              <Field label="Submission notes" htmlFor="sub-content" required error={errors.content?.message}>
                <Textarea
                  id="sub-content"
                  invalid={!!errors.content}
                  placeholder="Summarize what you completed or revised…"
                  {...register("content")}
                />
              </Field>
              <Field label="Reference link (optional)" htmlFor="sub-link" error={errors.link?.message}>
                <Input id="sub-link" placeholder="https://…" {...register("link")} />
              </Field>
              <Button type="submit" size="sm" loading={isSubmitting}>
                <Send /> Submit work
              </Button>
            </form>
          </Panel>

          <Panel title="Review & approval" description="Approve to mark Completed, or request a revision.">
            <div className="space-y-3">
              <Field label="Review comment" htmlFor="rev-note">
                <Textarea
                  id="rev-note"
                  placeholder="Feedback or revision instructions…"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="dark" onClick={() => handleReview("approved")}>
                  <CheckCircle2 /> Approve & complete
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => handleReview("revision_required")}>
                  <RotateCcw /> Request revision
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title="Submission & revision history" flush>
            {(task.submissions ?? []).length === 0 ? (
              <div className="p-4">
                <EmptyState compact title="No submissions yet" description="Work submissions and review notes will appear here." />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {(task.submissions ?? []).map((s) => (
                  <li key={s.id} className="space-y-2 px-4 py-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold">
                        {s.submittedBy} <span className="tabular font-normal text-xs text-muted">· {formatDateTime(s.submittedAt)}</span>
                      </p>
                      <StatusBadge status={s.reviewStatus} />
                    </div>
                    <p className="text-muted">{s.content}</p>
                    {s.link && (
                      <a
                        href={s.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-signal-600 hover:underline"
                      >
                        Open attachment <ExternalLink className="size-3" />
                      </a>
                    )}
                    {s.reviewNote && (
                      <div className="rounded-md border border-line bg-canvas px-3 py-2 text-xs">
                        <p className="font-bold text-ink">Review by {s.reviewer ?? "Reviewer"}</p>
                        <p className="mt-0.5 text-muted">{s.reviewNote}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <TaskFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        programs={programs}
        divisions={divisions.map((d) => d.name)}
        initial={task}
        onSave={(updated) => setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete task?"
        description={`Remove "${task.title}" from the mock task list?`}
        confirmLabel="Delete"
        onConfirm={() => {
          setTasks((prev) => prev.filter((t) => t.id !== task.id));
          toast.success("Task deleted");
          router.push("/portal/tasks");
        }}
      />
    </div>
  );
}
