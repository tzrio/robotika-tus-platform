"use client";

import * as React from "react";
import { toast } from "sonner";
import type { ActionFeedback } from "../events/actions";
import { deleteDivisionAction, updateDivisionAction } from "./actions";

const initialState: ActionFeedback = { status: "idle", message: "" };

export function DivisionCardActions({
  division,
  canUpdate,
  canDelete,
}: {
  division: { id: string; name: string; tagline: string; description: string; is_active: boolean };
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [updateState, updateAction, isUpdating] = React.useActionState(updateDivisionAction, initialState);
  const [deleteState, deleteAction, isDeleting] = React.useActionState(deleteDivisionAction, initialState);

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
            <input type="hidden" name="divisionId" value={division.id} />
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
          <input type="hidden" name="divisionId" value={division.id} />
          <input
            name="name"
            defaultValue={division.name}
            required
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
            placeholder="Division name"
          />
          <input
            name="tagline"
            defaultValue={division.tagline}
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
            placeholder="Tagline"
          />
          <textarea
            name="description"
            defaultValue={division.description}
            rows={2}
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
            placeholder="Description"
          />
          <select
            name="isActive"
            defaultValue={division.is_active ? "true" : "false"}
            className="w-full rounded border border-line bg-surface px-2.5 py-1.5 text-xs"
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <button
            type="submit"
            disabled={isUpdating}
            className="w-full rounded bg-graphite-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
          >
            {isUpdating ? "Saving..." : "Save Changes"}
          </button>
        </form>
      )}
    </div>
  );
}
