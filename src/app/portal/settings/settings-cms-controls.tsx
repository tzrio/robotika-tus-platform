"use client";

import { useActionState } from "react";
import { updateOrganizationSettingAction } from "./actions";
import type { ActionFeedback } from "../events/actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function SettingEditorForm({
  settingKey,
  label,
  defaultValue,
  helperText,
}: {
  settingKey: string;
  label: string;
  defaultValue: string;
  helperText: string;
}) {
  const [state, formAction, isPending] = useActionState(updateOrganizationSettingAction, INITIAL);

  return (
    <form action={formAction} className="space-y-2 rounded-lg border border-line bg-surface p-4">
      <input type="hidden" name="key" value={settingKey} />
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wide text-ink">{label}</label>
        <span className="font-mono text-[11px] text-muted">{settingKey}</span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          name="value"
          defaultValue={defaultValue}
          required
          disabled={isPending}
          className="flex-1 rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs"
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
      </div>
      <p className="text-[11px] text-muted">{helperText}</p>
      {state.status !== "idle" && (
        <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
