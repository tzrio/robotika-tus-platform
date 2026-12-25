import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchDivisionsWithCounts, fetchMembersDirectory } from "@/lib/supabase/repositories/core-rms";

export const metadata: Metadata = { title: "Members" };

export default async function PortalMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; division?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [membersRes, divRes] = await Promise.all([
    fetchMembersDirectory({
      q: sp.q,
      status: sp.status,
      divisionId: sp.division,
      page,
      pageSize: 20,
    }),
    fetchDivisionsWithCounts(),
  ]);

  if (membersRes.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>members.read</code>) to view the member directory.
      </Alert>
    );
  }

  if (membersRes.status === "error") {
    return (
      <Alert tone="error" title="Failed to load members">
        {membersRes.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = membersRes.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const divisions = divRes.status === "ok" ? divRes.data : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">RMS / Core Directory</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Members</h1>
          <p className="mt-1 text-sm text-muted">Live member records scoped by PostgreSQL RLS ({total} total).</p>
        </div>
      </div>

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search name or member no..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select
          name="status"
          defaultValue={sp.status ?? ""}
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="alumni">Alumni</option>
          <option value="inactive">Inactive</option>
          <option value="resigned">Resigned</option>
        </select>
        <select
          name="division"
          defaultValue={sp.division ?? ""}
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        >
          <option value="">All divisions</option>
          {divisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800"
        >
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No members found">
          No member records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Member No</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Division</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((m) => (
                <tr key={m.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3 font-mono text-xs">{m.member_no}</td>
                  <td className="px-4 py-3 font-semibold">{m.full_name}</td>
                  <td className="px-4 py-3 text-muted">{m.division_name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{m.period_name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={m.status === "active" ? "ok" : "neutral"}>{m.status}</Badge>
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
              <Link
                href={`/portal/members?page=${page - 1}`}
                className="rounded border border-line px-3 py-1.5 font-bold text-ink"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/portal/members?page=${page + 1}`}
                className="rounded border border-line px-3 py-1.5 font-bold text-ink"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
