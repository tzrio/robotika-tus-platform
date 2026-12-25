"use client";

import { useActionState } from "react";
import { updateTaskStatusAction } from "./actions";
import type { ActionFeedback } from "../events/actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function UpdateTaskStatusForm({ taskId, currentStatus }: { taskId: string; currentStatus: string }) {
  const [state, formAction, isPending] = useActionState(updateTaskStatusAction, INITIAL);

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="taskId" value={taskId} />
      <select name="status" defaultValue={currentStatus} disabled={isPending} className="rounded border border-line bg-canvas px-2 py-1 text-xs">
        <option value="not_started">not_started</option>
        <option value="in_progress">in_progress</option>
        <option value="submitted">submitted</option>
        <option value="under_review">under_review</option>
        <option value="revision_required">revision_required</option>
        <option value="completed">completed</option>
      </select>
      <button type="submit" disabled={isPending} className="rounded bg-graphite-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50">
        {isPending ? "Saving..." : "Update"}
      </button>
      {state.status === "error" && <span className="text-[11px] text-signal-600">{state.message}</span>}
    </form>
  );
}
