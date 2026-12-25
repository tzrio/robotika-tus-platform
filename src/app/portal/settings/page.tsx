import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchOrganizationPeriods } from "@/lib/supabase/repositories/core-rms";

export const metadata: Metadata = { title: "Organization Periods & Settings" };

export default async function PortalSettingsPage() {
  const res = await fetchOrganizationPeriods();

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission to view organization periods.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load organization periods">
        {res.message}
      </Alert>
    );
  }

  const periods = res.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Configuration</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Organization Periods</h1>
        <p className="mt-1 text-sm text-muted">
          Read-only view of management periods from Supabase. Period activation requires <code>settings.update</code> via <code>rpc_activate_period</code>.
        </p>
      </div>

      {periods.length === 0 ? (
        <Alert tone="info" title="No management periods configured">
          No organization periods exist in the database yet.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Start Date</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">System Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {periods.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{p.starts_on}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{p.ends_on}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === "active" ? "ok" : "neutral"}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {p.is_current ? <Badge tone="signal">Current</Badge> : <span className="text-xs text-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
