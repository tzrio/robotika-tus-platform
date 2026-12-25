"use client";

import { useActionState } from "react";
import { createEventAction, type ActionFeedback } from "./actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function CreateEventForm() {
  const [state, formAction, isPending] = useActionState(createEventAction, INITIAL);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">Action / events.create</p>
        <h2 className="font-display text-base font-bold text-ink">Create Draft Event</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input name="title" required disabled={isPending} placeholder="Event title..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="type" required disabled={isPending} defaultValue="workshop" placeholder="Type..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="location" required disabled={isPending} placeholder="Location..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="startsAt" type="datetime-local" required disabled={isPending} className="rounded-md border border-line bg-canvas px-3 py-2 text-xs" />
        <input name="periodId" required disabled={isPending} placeholder="Period UUID" className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs" />
      </div>
      <input name="description" disabled={isPending} placeholder="Description (optional)..." className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
      <div className="flex items-center justify-between gap-3">
        <button type="submit" disabled={isPending} className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50">
          {isPending ? "Creating..." : "Create Event"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
