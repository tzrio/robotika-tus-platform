import type { Program, TaskItem, TaskSubmission } from "@/types";
import type { ProgramFormValues, SubmissionFormValues, TaskFormValues } from "./schemas";

export function createProgramFromForm(values: ProgramFormValues, periodId = "p-2027"): Program {
  return {
    id: `prog-${Date.now()}`,
    periodId,
    name: values.name.trim(),
    description: values.description.trim(),
    division: values.division || null,
    pic: values.pic.trim(),
    status: values.status,
    startsOn: values.startsOn,
    endsOn: values.endsOn,
  };
}

export function createTaskFromForm(values: TaskFormValues, programs: Program[]): TaskItem {
  const prog = programs.find((p) => p.id === values.programId);
  return {
    id: `tk-${Date.now()}`,
    programId: values.programId,
    program: prog?.name ?? "General",
    title: values.title.trim(),
    description: values.description?.trim() ?? "",
    assignee: values.assignee.trim(),
    division: values.division || prog?.division || undefined,
    dueAt: values.dueAt.length === 10 ? `${values.dueAt}T23:59:00+07:00` : values.dueAt,
    priority: values.priority,
    status: values.status,
    submissions: [],
  };
}

export function submitTaskWork(task: TaskItem, values: SubmissionFormValues, submittedBy: string): TaskItem {
  const submission: TaskSubmission = {
    id: `sub-${Date.now()}`,
    submittedBy,
    submittedAt: new Date().toISOString(),
    content: values.content.trim(),
    link: values.link?.trim() || undefined,
    reviewStatus: "pending",
  };
  return {
    ...task,
    status: "submitted",
    submissions: [submission, ...(task.submissions ?? [])],
  };
}

export function reviewTaskSubmission(
  task: TaskItem,
  decision: "approved" | "revision_required",
  reviewer: string,
  reviewNote: string,
): TaskItem {
  const submissions = task.submissions ?? [];
  const updatedSubmissions =
    submissions.length > 0
      ? submissions.map((s, idx) =>
          idx === 0
            ? {
                ...s,
                reviewStatus: decision,
                reviewer,
                reviewNote: reviewNote.trim() || undefined,
                reviewedAt: new Date().toISOString(),
              }
            : s,
        )
      : submissions;

  return {
    ...task,
    status: decision === "approved" ? "completed" : "revision_required",
    submissions: updatedSubmissions,
  };
}

export function computeProgramProgress(programId: string, tasks: TaskItem[]): { done: number; total: number; percent: number } {
  const matching = tasks.filter((t) => t.programId === programId);
  const done = matching.filter((t) => t.status === "completed").length;
  const percent = matching.length > 0 ? Math.round((done / matching.length) * 100) : 0;
  return { done, total: matching.length, percent };
}
