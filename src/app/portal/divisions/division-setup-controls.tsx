"use client";

import * as React from "react";
import { Alert } from "@/components/ui/feedback";
import type { ActionFeedback } from "../events/actions";
import { createDivisionAction, initializeOfficialDivisionsAction } from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function DivisionSetupControls({ hasDivisions }: { hasDivisions: boolean }) {
  const [createState, createAction, isCreating] = React.useActionState(createDivisionAction, initialState);
  const [initState, initAction, isInitializing] = React.useActionState(
    initializeOfficialDivisionsAction,
    initialState
  );

  return (
    <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink">
            Division Administration
          </h2>
          <p className="mt-1 text-xs text-muted">
            Create organizational divisions or initialize the 4 official Robotika TUS divisions (Software, Mechanical,
            Electrical, Kominfo).
          </p>
        </div>
        {!hasDivisions && (
          <form action={initAction}>
            <button
              type="submit"
              disabled={isInitializing}
              className="rounded-md bg-signal-600 px-3 py-2 text-xs font-bold text-white hover:bg-signal-700 disabled:opacity-50"
            >
              {isInitializing ? "Initializing..." : "Initialize 4 Official Divisions"}
            </button>
          </form>
        )}
      </div>

      {initState.status !== "idle" && (
        <Alert tone={initState.status === "ok" ? "ok" : "error"} title="Official Divisions">
          {initState.message}
        </Alert>
      )}
      {createState.status !== "idle" && (
        <Alert tone={createState.status === "ok" ? "ok" : "error"} title="Create Division">
          {createState.message}
        </Alert>
      )}

      <form action={createAction} className="grid gap-3 sm:grid-cols-4">
        <input
          name="name"
          required
          placeholder="Division name (e.g. Software)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <input
          name="code"
          required
          placeholder="Code (e.g. SW)"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs uppercase"
        />
        <input
          name="tagline"
          placeholder="Short tagline (optional)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={isCreating}
          className="rounded-md bg-graphite-900 px-3 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isCreating ? "Creating..." : "Add Division"}
        </button>
      </form>
    </div>
  );
}
