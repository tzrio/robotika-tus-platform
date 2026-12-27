import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchOrgStructure } from "@/lib/supabase/repositories/core-rms";
import { PositionSetupControls } from "./position-setup-controls";
import { PositionCardActions } from "./position-card-actions";

export const metadata: Metadata = { title: "Organizational Structure" };

export default async function PortalStructurePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const sp = await searchParams;
  const [res, canCreateStructure, canUpdateStructure, canDeleteStructure] = await Promise.all([
    fetchOrgStructure(sp.period),
    checkServerPermission("structure.create"),
    checkServerPermission("structure.update"),
    checkServerPermission("structure.delete"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>structure.read</code>) to view organizational structure.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load structure">
        {res.message}
      </Alert>
    );
  }

  const { periods, selectedPeriod, positions } = res.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">RMS / Governance</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Organizational Structure</h1>
          <p className="mt-1 text-sm text-muted">
            Live positions and assigned holders from Supabase{selectedPeriod ? ` · Period ${selectedPeriod.name}` : ""}.
          </p>
        </div>
        {periods.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <Link
                key={p.id}
                href={`/portal/structure?period=${p.id}`}
                className={`rounded-md border px-3 py-1.5 text-xs font-bold ${
                  selectedPeriod?.id === p.id
                    ? "border-graphite-900 bg-graphite-900 text-white"
                    : "border-line bg-surface text-ink hover:bg-canvas"
                }`}
              >
                {p.name} {p.is_current ? "(Current)" : ""}
              </Link>
            ))}
          </div>
        )}
      </div>

      {canCreateStructure && selectedPeriod && (
        <PositionSetupControls
          periodId={selectedPeriod.id}
          periodName={selectedPeriod.name}
          hasPositions={positions.length > 0}
        />
      )}

      {positions.length === 0 ? (
        <Alert tone="info" title="No positions recorded">
          No organizational positions have been configured for the selected period yet.
        </Alert>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {positions.map((pos) => {
            const parent = positions.find((p) => p.id === pos.parent_position_id);
            return (
              <div key={pos.id} className="rounded-lg border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="label-mono text-signal-600">{pos.code}</span>
                  {pos.division_name && <Badge tone="neutral">{pos.division_name}</Badge>}
                </div>
                <h2 className="mt-2 font-display text-base font-extrabold">{pos.title}</h2>
                {parent && (
                  <p className="mt-1 text-xs text-muted">Reports to: {parent.title}</p>
                )}
                <PositionCardActions
                  position={{
                    id: pos.id,
                    title: pos.title,
                    parent_position_id: pos.parent_position_id,
                  }}
                  allPositions={positions.map((p) => ({ id: p.id, title: p.title, code: p.code }))}
                  canUpdate={canUpdateStructure}
                  canDelete={canDeleteStructure}
                />
                <div className="mt-3 border-t border-line pt-3 text-xs">
                  {pos.holders.length === 0 ? (
                    <span className="text-muted">Vacant (no assigned member)</span>
                  ) : (
                    <ul className="space-y-1">
                      {pos.holders.map((h) => (
                        <li key={h.member_id} className="flex items-center justify-between">
                          <span className="font-semibold text-ink">{h.full_name}</span>
                          <Badge tone={h.status === "active" ? "ok" : "neutral"}>{h.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
