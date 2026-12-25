"use client";

import { useActionState } from "react";
import { createProjectAction } from "./actions";
import type { ActionFeedback } from "../events/actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function CreateProjectForm() {
  const [state, formAction, isPending] = useActionState(createProjectAction, INITIAL);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">Action / projects.create</p>
        <h2 className="font-display text-base font-bold text-ink">Create Engineering Project</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <input name="name" required disabled={isPending} placeholder="Project name..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="category" required disabled={isPending} placeholder="Category..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="periodId" required disabled={isPending} placeholder="Period UUID" className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs" />
        <input name="leaderMemberId" required disabled={isPending} placeholder="Leader Member UUID" className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs" />
        <input name="startDate" type="date" required disabled={isPending} className="rounded-md border border-line bg-canvas px-3 py-2 text-xs" />
        <input name="targetDate" type="date" required disabled={isPending} className="rounded-md border border-line bg-canvas px-3 py-2 text-xs" />
      </div>
      <input name="description" disabled={isPending} placeholder="Description (optional)..." className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
      <div className="flex items-center justify-between gap-3">
        <button type="submit" disabled={isPending} className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50">
          {isPending ? "Creating..." : "Create Project"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
