import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchMemberDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Member Detail" };

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchMemberDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>members.read</code>) to view this member.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load member">
        {res.message}
      </Alert>
    );
  }

  const m = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{m.member_no}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{m.full_name}</h1>
        </div>
        <Link href="/portal/members" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Members
        </Link>
      </div>
      <div className="grid gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
        <div>
          <p className="label-mono text-muted">Status</p>
          <div className="mt-1">
            <Badge tone={m.status === "active" ? "ok" : "neutral"}>{m.status}</Badge>
          </div>
        </div>
        <div>
          <p className="label-mono text-muted">NIM / Study Program</p>
          <p className="mt-1 text-sm text-ink">
            {m.nim ?? "-"} · {m.study_program ?? "-"}
          </p>
        </div>
        <div>
          <p className="label-mono text-muted">Joined Period</p>
          <p className="mt-1 text-sm text-ink">{m.joined_period ?? "-"}</p>
        </div>
        <div>
          <p className="label-mono text-muted">Divisions</p>
          <p className="mt-1 text-sm text-ink">{m.divisions.length > 0 ? m.divisions.join(", ") : "-"}</p>
        </div>
      </div>
    </div>
  );
}
