import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchDivisionsWithCounts } from "@/lib/supabase/repositories/core-rms";
import { DivisionSetupControls } from "./division-setup-controls";
import { DivisionCardActions } from "./division-card-actions";

export const metadata: Metadata = { title: "Divisions" };

export default async function PortalDivisionsPage() {
  const [res, canCreate, canUpdate, canDelete] = await Promise.all([
    fetchDivisionsWithCounts(),
    checkServerPermission("divisions.create"),
    checkServerPermission("divisions.update"),
    checkServerPermission("settings.update"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>divisions.read</code>) to view divisions.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load divisions">
        {res.message}
      </Alert>
    );
  }

  const divisions = res.data;

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Organization</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Divisions</h1>
        <p className="mt-1 text-sm text-muted">
          Live organizational divisions and active-period member counts from Supabase.
        </p>
      </div>

      {canCreate && <DivisionSetupControls hasDivisions={divisions.length > 0} />}

      {divisions.length === 0 ? (
        <Alert tone="info" title="No divisions configured">
          No division records exist in the database yet.
        </Alert>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {divisions.map((d) => (
            <div key={d.id} className="flex flex-col rounded-lg border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="label-mono text-signal-600">{d.code}</span>
                <Badge tone={d.is_active ? "ok" : "neutral"}>{d.is_active ? "Active" : "Inactive"}</Badge>
              </div>
              <h2 className="mt-2 font-display text-lg font-extrabold">{d.name}</h2>
              {d.tagline && <p className="mt-1 text-xs font-medium text-ink">{d.tagline}</p>}
              {d.description && <p className="mt-2 flex-1 text-xs text-muted">{d.description}</p>}
              <p className="mt-4 border-t border-line pt-3 font-mono text-xs text-muted">
                Active members: <strong className="text-ink">{d.activeMemberCount}</strong>
              </p>
              <DivisionCardActions
                division={{
                  id: d.id,
                  name: d.name,
                  tagline: d.tagline ?? "",
                  description: d.description ?? "",
                  is_active: d.is_active,
                }}
                canUpdate={canUpdate}
                canDelete={canDelete}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
