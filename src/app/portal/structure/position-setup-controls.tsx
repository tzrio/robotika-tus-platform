"use client";

import * as React from "react";
import { Alert } from "@/components/ui/feedback";
import type { ActionFeedback } from "../events/actions";
import { createOrgPositionAction, initializeOfficialPositionsAction } from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function PositionSetupControls({
  periodId,
  periodName,
  hasPositions,
}: {
  periodId: string;
  periodName: string;
  hasPositions: boolean;
}) {
  const [createState, createAction, isCreating] = React.useActionState(createOrgPositionAction, initialState);
  const [initState, initAction, isInitializing] = React.useActionState(
    initializeOfficialPositionsAction,
    initialState
  );

  return (
    <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink">
            Position Administration ({periodName})
          </h2>
          <p className="mt-1 text-xs text-muted">
            Create organizational positions or initialize the 10 approved Robotika TUS positions (including{" "}
            <code>CHAIR</code> and <code>VICE_CHAIR</code> letter approvers).
          </p>
        </div>
        {!hasPositions && (
          <form action={initAction}>
            <input type="hidden" name="periodId" value={periodId} />
            <button
              type="submit"
              disabled={isInitializing}
              className="rounded-md bg-signal-600 px-3 py-2 text-xs font-bold text-white hover:bg-signal-700 disabled:opacity-50"
            >
              {isInitializing ? "Initializing..." : "Initialize 10 Official Positions"}
            </button>
          </form>
        )}
      </div>

      {initState.status !== "idle" && (
        <Alert tone={initState.status === "ok" ? "ok" : "error"} title="Official Positions">
          {initState.message}
        </Alert>
      )}
      {createState.status !== "idle" && (
        <Alert tone={createState.status === "ok" ? "ok" : "error"} title="Create Position">
          {createState.message}
        </Alert>
      )}

      <form action={createAction} className="grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="periodId" value={periodId} />
        <input
          name="code"
          required
          placeholder="Position code (e.g. CHAIR)"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs uppercase"
        />
        <input
          name="title"
          required
          placeholder="Position title (e.g. Chairperson)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={isCreating}
          className="rounded-md bg-graphite-900 px-3 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isCreating ? "Creating..." : "Add Position"}
        </button>
      </form>
    </div>
  );
}
