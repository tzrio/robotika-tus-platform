import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchRecruitmentDirectory } from "@/lib/supabase/repositories/administration-rms";

export const metadata: Metadata = { title: "Recruitment" };

export default async function PortalRecruitmentPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; stage?: string; batchId?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const res = await fetchRecruitmentDirectory({
    q: sp.q,
    stage: sp.stage,
    batchId: sp.batchId,
    page,
    pageSize: 20,
  });

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>recruitment.read</code>) to view recruitment data.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load recruitment data">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize, batches, permissions } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">RMS / Talent</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Recruitment</h1>
          <p className="mt-1 text-sm text-muted">
            Live recruitment batches and applicants ({total} applicants). Registration windows strictly enforce <code>opens_at &lt;= now() &lt; closes_at</code> in PostgreSQL.
          </p>
        </div>
        {!permissions.canDecide && <Badge tone="neutral">Read-Only (recruitment.decide pending)</Badge>}
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold">Batches ({batches.length})</h2>
        {batches.length === 0 ? (
          <Alert tone="info" title="No recruitment batches">
            No recruitment batches are currently configured.
          </Alert>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {batches.map((b) => (
              <div key={b.id} className="rounded-lg border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{b.name}</p>
                  <Badge tone={b.status === "open" && b.schedule_valid ? "ok" : "neutral"}>{b.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted">{b.period_name ?? "-"}</p>
                <p className="mt-2 font-mono text-[11px] text-muted">
                  {b.schedule_valid
                    ? `${new Date(b.opens_at!).toLocaleDateString("id-ID")} → ${new Date(b.closes_at!).toLocaleDateString("id-ID")}`
                    : "Schedule unconfigured (fail-closed)"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search name, NIM, study program..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="stage" defaultValue={sp.stage ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All stages</option>
          <option value="registered">Registered</option>
          <option value="interview">Interview</option>
          <option value="trial">Trial</option>
          <option value="exam">Exam</option>
          <option value="decision">Decision</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
        <select name="batchId" defaultValue={sp.batchId ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No applicants found">
          No applicant records match the current filter or active RLS division scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Preferred Division</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Decision</th>
                <th className="px-4 py-3">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((a) => (
                <tr key={a.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{a.full_name}</p>
                    <p className="font-mono text-xs text-muted">
                      {a.nim} · {a.study_program} ({a.intake_year})
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-ink">{a.preferred_division_name}</p>
                    {a.second_choice_division_name && <p className="text-muted">2nd: {a.second_choice_division_name}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={a.stage === "accepted" ? "ok" : a.stage === "rejected" ? "signal" : "neutral"}>
                      {a.stage}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {a.decision ? a.decision : "Pending"}
                    {a.transferred_member_id ? " · Transferred" : ""}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(a.registered_at).toLocaleDateString("id-ID")}
                  </td>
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
              <Link href={`/portal/recruitment?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/recruitment?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
