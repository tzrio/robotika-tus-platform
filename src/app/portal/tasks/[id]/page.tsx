import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchTaskDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Task Detail" };

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchTaskDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>tasks.read</code>) to view this task.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load task">
        {res.message}
      </Alert>
    );
  }

  const t = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{t.program_name}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{t.title}</h1>
        </div>
        <Link href="/portal/tasks" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Tasks
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={t.status === "completed" ? "ok" : "neutral"}>{t.status}</Badge>
          <Badge tone={t.priority === "high" ? "signal" : "neutral"}>{t.priority}</Badge>
          {t.division_name && <Badge tone="neutral">{t.division_name}</Badge>}
        </div>
        <p className="text-sm text-ink">{t.description || "No description."}</p>
        <p className="text-xs text-muted">
          Assignee: <strong className="text-ink">{t.assignee_name}</strong> · Due:{" "}
          <span className="font-mono">{new Date(t.due_at).toLocaleDateString("id-ID")}</span>
        </p>
      </div>
    </div>
  );
}
