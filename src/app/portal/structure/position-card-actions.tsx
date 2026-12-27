"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ActionFeedback } from "../events/actions";
import { deleteOrgPositionAction, updateOrgPositionAction } from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function PositionCardActions({
  position,
  allPositions,
  canUpdate,
  canDelete,
}: {
  position: { id: string; title: string; parent_position_id: string | null; sort_order?: number };
  allPositions: Array<{ id: string; title: string; code: string }>;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [updateState, updateAction, isUpdating] = React.useActionState(updateOrgPositionAction, initialState);
  const [deleteState, deleteAction, isDeleting] = React.useActionState(deleteOrgPositionAction, initialState);

  React.useEffect(() => {
    if (updateState.status === "ok") {
      toast.success(updateState.message);
      const id = requestAnimationFrame(() => setEditing(false));
      return () => cancelAnimationFrame(id);
    } else if (updateState.status === "error") {
      toast.error(updateState.message);
    }
  }, [updateState]);

  React.useEffect(() => {
    if (deleteState.status === "ok") {
      toast.success(deleteState.message);
      const id = requestAnimationFrame(() => setConfirmDelete(false));
      return () => cancelAnimationFrame(id);
    } else if (deleteState.status === "error") {
      toast.error(deleteState.message);
    }
  }, [deleteState]);

  if (!canUpdate && !canDelete) return null;

  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {canUpdate && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded border border-line px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-canvas"
          >
            {editing ? "Cancel" : "Edit"}
          </button>
        )}
        {canDelete && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="rounded border border-red-300 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-50"
          >
            Delete
          </button>
        )}
        {canDelete && confirmDelete && (
          <form action={deleteAction} className="flex items-center gap-1.5">
            <input type="hidden" name="positionId" value={position.id} />
            <button
              type="submit"
              disabled={isDeleting}
              className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded border border-line px-2 py-1 text-[11px] font-semibold text-muted"
            >
              Cancel
            </button>
          </form>
        )}
      </div>

      {editing && canUpdate && (
        <form action={updateAction} className="space-y-2 rounded-md bg-canvas p-3">
          <input type="hidden" name="positionId" value={position.id} />
          <input
            name="title"
            defaultValue={position.title}
            required
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
            placeholder="Position title"
          />
          <select
            name="parentPositionId"
            defaultValue={position.parent_position_id ?? ""}
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
          >
            <option value="">No parent (top-level)</option>
            {allPositions
              .filter((p) => p.id !== position.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
          </select>
          <input
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={position.sort_order ?? 0}
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 font-mono text-xs"
            placeholder="Sort order"
          />
          <button
            type="submit"
            disabled={isUpdating}
            className="w-full rounded bg-graphite-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
          >
            {isUpdating ? "Saving..." : "Save Position"}
          </button>
        </form>
      )}
    </div>
  );
}
