"use client";

import * as React from "react";
import { Alert } from "@/components/ui/feedback";
import { toast } from "sonner";
import type { ActionFeedback } from "../events/actions";
import {
  activateOrganizationPeriodAction,
  createOrganizationPeriodAction,
  updateOrganizationPeriodAction,
} from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function PeriodSetupControls({
  periods,
}: {
  periods: Array<{
    id: string;
    name: string;
    starts_on: string;
    ends_on: string;
    status: string;
    is_current: boolean;
  }>;
}) {
  const [createState, createAction, isCreating] = React.useActionState(
    createOrganizationPeriodAction,
    initialState
  );
  const [activateState, activateAction, isActivating] = React.useActionState(
    activateOrganizationPeriodAction,
    initialState
  );
  const [updateState, updateAction, isUpdating] = React.useActionState(
    updateOrganizationPeriodAction,
    initialState
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (updateState.status === "ok") {
      toast.success(updateState.message);
      const id = requestAnimationFrame(() => setEditingId(null));
      return () => cancelAnimationFrame(id);
    } else if (updateState.status === "error") {
      toast.error(updateState.message);
    }
  }, [updateState]);

  const nonCurrentPeriods = periods.filter((p) => !p.is_current);
  const editingPeriod = periods.find((p) => p.id === editingId) ?? null;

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

      {periods.length > 0 && (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-ink">Edit Period:</span>
            {periods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditingId(editingId === p.id ? null : p.id)}
                className={`rounded border px-2.5 py-1 text-[11px] font-bold ${
                  editingId === p.id
                    ? "border-graphite-900 bg-graphite-900 text-white"
                    : "border-line bg-canvas text-ink hover:bg-surface"
                }`}
              >
                {p.name} {p.is_current ? "(Active)" : ""}
              </button>
            ))}
          </div>

          {editingPeriod && (
            <form action={updateAction} className="grid gap-3 rounded-md bg-canvas p-3 sm:grid-cols-4">
              <input type="hidden" name="periodId" value={editingPeriod.id} />
              <input
                name="name"
                defaultValue={editingPeriod.name}
                required
                className="rounded-md border border-line bg-surface px-3 py-2 text-xs"
                placeholder="Period name"
              />
              <input
                name="startsOn"
                type="date"
                defaultValue={editingPeriod.starts_on}
                required
                aria-label="Edit start date"
                className="rounded-md border border-line bg-surface px-3 py-2 font-mono text-xs"
              />
              <input
                name="endsOn"
                type="date"
                defaultValue={editingPeriod.ends_on}
                required
                aria-label="Edit end date"
                className="rounded-md border border-line bg-surface px-3 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={isUpdating}
                className="rounded-md bg-graphite-900 px-3 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
              >
                {isUpdating ? "Saving..." : "Save Period"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
