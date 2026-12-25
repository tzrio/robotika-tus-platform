import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchTasksDirectory } from "@/lib/supabase/repositories/operational-rms";
import { UpdateTaskStatusForm } from "./task-mutation-controls";

export const metadata: Metadata = { title: "Tasks & Programs" };

export default async function PortalTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; priority?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, canUpdate] = await Promise.all([
    fetchTasksDirectory({ q: sp.q, status: sp.status, priority: sp.priority, page, pageSize: 20 }),
    checkServerPermission("tasks.update"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>tasks.read</code>) to view tasks and programs.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load tasks">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Operations</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Tasks & Programs</h1>
        <p className="mt-1 text-sm text-muted">Live task records scoped by PostgreSQL RLS ({total} total).</p>
      </div>

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search task, program, or assignee..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="not_started">Not Started</option>
          <option value="in_progress">In Progress</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="revision_required">Revision Required</option>
          <option value="completed">Completed</option>
        </select>
        <select name="priority" defaultValue={sp.priority ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No tasks found">
          No task records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Program / Division</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Priority / Status</th>
                {canUpdate && <th className="px-4 py-3">Update Status</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((t) => (
                <tr key={t.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{t.title}</p>
                    {t.description && <p className="line-clamp-1 text-xs text-muted">{t.description}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    <p className="font-medium text-ink">{t.program_name}</p>
                    <p>{t.division_name ?? "Organization-wide"}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">{t.assignee_name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{new Date(t.due_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={t.priority === "high" ? "signal" : "neutral"}>{t.priority}</Badge>
                      <Badge tone={t.status === "completed" ? "ok" : "neutral"}>{t.status}</Badge>
                    </div>
                  </td>
                  {canUpdate && (
                    <td className="px-4 py-3">
                      <UpdateTaskStatusForm taskId={t.id} currentStatus={t.status} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={`/portal/tasks?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Previous</Link>}
            {page < totalPages && <Link href={`/portal/tasks?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Next</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
