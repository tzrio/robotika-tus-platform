import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchApplicantDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Applicant Detail" };

export default async function ApplicantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchApplicantDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>recruitment.read</code>) to view this applicant.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load applicant">
        {res.message}
      </Alert>
    );
  }

  const a = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{a.batch_name ?? "Recruitment"}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{a.full_name}</h1>
        </div>
        <Link href="/portal/recruitment" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Recruitment
        </Link>
      </div>
      <div className="grid gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
        <div>
          <p className="label-mono text-muted">NIM / Study Program</p>
          <p className="mt-1 text-sm text-ink">
            {a.nim} · {a.study_program} ({a.intake_year})
          </p>
        </div>
        <div>
          <p className="label-mono text-muted">Stage / Decision</p>
          <div className="mt-1 flex gap-2">
            <Badge tone={a.stage === "accepted" ? "ok" : a.stage === "rejected" ? "signal" : "neutral"}>{a.stage}</Badge>
            {a.decision && <Badge tone="neutral">{a.decision}</Badge>}
          </div>
        </div>
        <div>
          <p className="label-mono text-muted">Preferred Division</p>
          <p className="mt-1 text-sm text-ink">
            {a.preferred_division_name}
            {a.second_choice_division_name ? ` (2nd: ${a.second_choice_division_name})` : ""}
          </p>
        </div>
        <div>
          <p className="label-mono text-muted">Registered</p>
          <p className="mt-1 font-mono text-xs text-muted">{new Date(a.registered_at).toLocaleString("id-ID")}</p>
        </div>
      </div>
    </div>
  );
}
