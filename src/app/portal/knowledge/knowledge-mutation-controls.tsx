"use client";

import { useActionState } from "react";
import { createKnowledgeArticleAction } from "./actions";
import type { ActionFeedback } from "../events/actions";

const INITIAL: ActionFeedback = { status: "idle", message: "" };

export function CreateKnowledgeForm() {
  const [state, formAction, isPending] = useActionState(createKnowledgeArticleAction, INITIAL);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">Action / knowledge.create</p>
        <h2 className="font-display text-base font-bold text-ink">Create Knowledge Article Draft</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <input name="title" required disabled={isPending} placeholder="Article title..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="category" required disabled={isPending} placeholder="Category..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
        <input name="summary" required disabled={isPending} placeholder="Short summary..." className="rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
      </div>
      <textarea name="content" required rows={3} disabled={isPending} placeholder="Technical content..." className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm" />
      <div className="flex items-center justify-between gap-3">
        <button type="submit" disabled={isPending} className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50">
          {isPending ? "Saving..." : "Save Draft"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
