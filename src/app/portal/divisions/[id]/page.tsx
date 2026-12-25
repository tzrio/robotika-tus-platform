import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchDivisionDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Division Detail" };

export default async function DivisionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchDivisionDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>divisions.read</code>) to view this division.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load division">
        {res.message}
      </Alert>
    );
  }

  const d = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{d.code}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{d.name}</h1>
          {d.tagline && <p className="mt-1 text-sm text-muted">{d.tagline}</p>}
        </div>
        <Link href="/portal/divisions" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Divisions
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <Badge tone={d.is_active ? "ok" : "neutral"}>{d.is_active ? "active" : "inactive"}</Badge>
        <p className="text-sm text-ink">{d.description || "No description provided."}</p>
        {d.expertise.length > 0 && (
          <div>
            <p className="label-mono text-muted">Expertise</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.expertise.map((e) => (
                <Badge key={e} tone="neutral">
                  {e}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
