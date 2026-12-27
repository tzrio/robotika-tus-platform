"use client";

import * as React from "react";
import { Alert } from "@/components/ui/feedback";
import type { ActionFeedback } from "../events/actions";
import { activateOrganizationPeriodAction, createOrganizationPeriodAction } from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function PeriodSetupControls({
  periods,
}: {
  periods: Array<{ id: string; name: string; status: string; is_current: boolean }>;
}) {
  const [createState, createAction, isCreating] = React.useActionState(
    createOrganizationPeriodAction,
    initialState
  );
  const [activateState, activateAction, isActivating] = React.useActionState(
    activateOrganizationPeriodAction,
    initialState
  );

  const nonCurrentPeriods = periods.filter((p) => !p.is_current);

  return (
    <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
      <div>
        <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink">
          Manage Organization Periods
        </h3>
        <p className="mt-1 text-xs text-muted">
          Create a new management period or atomically switch the single active period via{" "}
          <code>rpc_activate_period</code>.
        </p>
      </div>

      {createState.status !== "idle" && (
        <Alert tone={createState.status === "ok" ? "ok" : "error"} title="Create Period">
          {createState.message}
        </Alert>
      )}
      {activateState.status !== "idle" && (
        <Alert tone={activateState.status === "ok" ? "ok" : "error"} title="Activate Period">
          {activateState.message}
        </Alert>
      )}

      <form action={createAction} className="grid gap-3 sm:grid-cols-4">
        <input
          name="name"
          required
          placeholder="Period name (e.g. 2027)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <input
          name="startsOn"
          type="date"
          required
          aria-label="Start date"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs"
        />
        <input
          name="endsOn"
          type="date"
          required
          aria-label="End date"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs"
        />
        <button
          type="submit"
          disabled={isCreating}
          className="rounded-md bg-graphite-900 px-3 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isCreating ? "Creating..." : "Create Period"}
        </button>
      </form>

      {nonCurrentPeriods.length > 0 && (
        <form action={activateAction} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <select
            name="periodId"
            required
            className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
          >
            {nonCurrentPeriods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.status})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isActivating}
            className="rounded-md bg-signal-600 px-3 py-2 text-xs font-bold text-white hover:bg-signal-700 disabled:opacity-50"
          >
            {isActivating ? "Activating..." : "Set as Active Period"}
          </button>
        </form>
      )}
    </div>
  );
}
