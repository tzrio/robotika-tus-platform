"use client";

import { useActionState } from "react";
import { recordAttendanceAction } from "./actions";
import type { ActionFeedback } from "../events/actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function RecordAttendanceForm() {
  const [state, formAction, isPending] = useActionState(recordAttendanceAction, INITIAL);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">Action / attendance.create</p>
        <h2 className="font-display text-base font-bold text-ink">Record Attendance</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input name="eventId" required disabled={isPending} placeholder="Event UUID" className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs" />
        <input name="memberId" required disabled={isPending} placeholder="Member UUID" className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs" />
        <select name="status" required disabled={isPending} defaultValue="present" className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="present">Present</option>
          <option value="late">Late</option>
          <option value="excused">Excused</option>
          <option value="absent">Absent</option>
          <option value="online_exception">Online Exception</option>
        </select>
        <input name="note" disabled={isPending} placeholder="Note (optional)..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="submit" disabled={isPending} className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50">
          {isPending ? "Recording..." : "Record Attendance"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
