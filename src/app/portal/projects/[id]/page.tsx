import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchProjectDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Project Detail" };

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchProjectDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>projects.read</code>) to view this project.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load project">
        {res.message}
      </Alert>
    );
  }

  const p = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{p.category}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{p.name}</h1>
        </div>
        <Link href="/portal/projects" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Projects
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={p.status === "active" || p.status === "completed" ? "ok" : "neutral"}>{p.status}</Badge>
          <Badge tone={p.priority === "high" ? "signal" : "neutral"}>{p.priority}</Badge>
          {p.division_name && <Badge tone="neutral">{p.division_name}</Badge>}
        </div>
        <p className="text-sm text-ink">{p.description || "No description."}</p>
        <p className="font-mono text-xs text-muted">
          {p.start_date} → {p.target_date}
        </p>
        <div>
          <p className="label-mono text-muted">Milestones ({p.milestones.length})</p>
          {p.milestones.length === 0 ? (
            <p className="mt-1 text-xs text-muted">No milestones recorded.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs">
              {p.milestones.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded border border-line bg-canvas px-3 py-2">
                  <span className="font-semibold text-ink">{m.title}</span>
                  <span className="font-mono text-muted">
                    {m.status} ({m.progress}%) · {m.due_on}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
