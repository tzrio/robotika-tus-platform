import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { fetchAnalyticsSummary } from "@/lib/supabase/repositories/engineering-analytics-rms";

export const metadata: Metadata = { title: "Analytics" };

function MetricCard({ label, value, sub }: { label: string; value: number | null; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <p className="label-mono text-muted">{label}</p>
      <p className="mt-2 font-display text-2xl font-extrabold text-ink">{value === null ? "Restricted" : value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

export default async function PortalAnalyticsPage() {
  const res = await fetchAnalyticsSummary();

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>analytics.read</code>) to view analytics.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load analytics">
        {res.message}
      </Alert>
    );
  }

  const d = res.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Analytics</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Operational Analytics</h1>
        <p className="mt-1 text-sm text-muted">
          Live deduplicated counts computed strictly within your PostgreSQL RLS scope (no service-role bypass).
        </p>
      </div>

      {d.partialScopeNotice && (
        <Alert tone="info" title="Partial RLS Scope">
          Some metrics are marked Restricted because your current role does not have read access to the underlying table.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard label="Active Members" value={d.membersActive} sub="Unique active members in RLS scope" />
        <MetricCard label="Active Divisions" value={d.divisionsActive} sub="Active organizational divisions" />
        <MetricCard
          label="Events"
          value={d.eventsTotal}
          sub={d.eventsCompleted !== null ? `${d.eventsCompleted} completed` : undefined}
        />
        <MetricCard
          label="Tasks"
          value={d.tasksTotal}
          sub={d.tasksCompleted !== null ? `${d.tasksCompleted} completed` : undefined}
        />
        <MetricCard
          label="Projects"
          value={d.projectsTotal}
          sub={d.projectsActive !== null ? `${d.projectsActive} active` : undefined}
        />
        <MetricCard label="Published Knowledge" value={d.knowledgePublished} sub="Published technical articles" />
      </div>
    </div>
  );
}
