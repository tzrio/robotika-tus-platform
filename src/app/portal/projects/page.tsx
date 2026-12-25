import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchProjectsDirectory } from "@/lib/supabase/repositories/engineering-analytics-rms";
import { CreateProjectForm } from "./project-mutation-controls";

export const metadata: Metadata = { title: "Projects" };

export default async function PortalProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; priority?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, canCreate] = await Promise.all([
    fetchProjectsDirectory({
      q: sp.q,
      status: sp.status,
      priority: sp.priority,
      category: sp.category,
      page,
      pageSize: 20,
    }),
    checkServerPermission("projects.create"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>projects.read</code>) to view engineering projects.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load projects">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Engineering</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Projects</h1>
        <p className="mt-1 text-sm text-muted">Live robotics &amp; engineering projects scoped by PostgreSQL RLS ({total} total).</p>
      </div>

      {canCreate && <CreateProjectForm />}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-5">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search name or description..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="planning">Planning</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select name="priority" defaultValue={sp.priority ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <input
          name="category"
          defaultValue={sp.category ?? ""}
          placeholder="Category..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No projects found">
          No project records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Leader / Team</th>
                <th className="px-4 py-3">Milestones</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-muted">
                      {p.category} {p.division_name ? `· ${p.division_name}` : ""} {p.period_name ? `· ${p.period_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-ink">{p.leader_name}</p>
                    <p className="text-muted">{p.member_count} member(s)</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {p.milestone_completed} / {p.milestone_total}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={p.priority === "high" ? "signal" : p.priority === "medium" ? "warn" : "neutral"}>
                      {p.priority}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === "completed" || p.status === "active" ? "ok" : "neutral"}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{p.target_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={`/portal/projects?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/projects?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
