import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { fetchDashboardSummary } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Dashboard" };

function StatCard({ label, value, href }: { label: string; value: number | null; href: string }) {
  return (
    <Link href={href} className="rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900">
      <p className="label-mono text-muted">{label}</p>
      <p className="mt-2 font-display text-2xl font-extrabold text-ink">{value === null ? "Restricted" : value}</p>
    </Link>
  );
}

export default async function PortalDashboardPage() {
  const res = await fetchDashboardSummary();

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>dashboard.read</code>) to view the RMS dashboard.
      </Alert>
    );
  }

  if (res.status === "error" || res.status === "not_found") {
    return (
      <Alert tone="error" title="Failed to load dashboard">
        {res.status === "error" ? res.message : "Dashboard data unavailable."}
      </Alert>
    );
  }

  const d = res.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Overview</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">
          Live operational summary scoped by PostgreSQL RLS
          {d.currentPeriodName ? ` · Active Period: ${d.currentPeriodName}` : ""}.
        </p>
      </div>

      {d.partialScopeNotice && (
        <Alert tone="info" title="Scoped Metrics">
          Some counters are marked Restricted because your current role does not have read access to the underlying module.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active Members" value={d.membersActive} href="/portal/members" />
        <StatCard label="Upcoming / Ongoing Events" value={d.eventsUpcoming} href="/portal/events" />
        <StatCard label="Open Tasks" value={d.tasksOpen} href="/portal/tasks" />
        <StatCard label="Active Projects" value={d.projectsActive} href="/portal/projects" />
      </div>
    </div>
  );
}
