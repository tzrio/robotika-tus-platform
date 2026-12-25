import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchOrganizationPeriods } from "@/lib/supabase/repositories/core-rms";
import { fetchAttendanceDirectory } from "@/lib/supabase/repositories/operational-rms";
import { RecordAttendanceForm } from "./attendance-mutation-controls";

export const metadata: Metadata = { title: "Attendance" };

export default async function PortalAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; period?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, periodsRes, canCreate] = await Promise.all([
    fetchAttendanceDirectory({ q: sp.q, status: sp.status, periodId: sp.period, page, pageSize: 20 }),
    fetchOrganizationPeriods(),
    checkServerPermission("attendance.create"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>attendance.read</code>) to view attendance records.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load attendance">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const periods = periodsRes.status === "ok" ? periodsRes.data : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Operations</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Attendance</h1>
        <p className="mt-1 text-sm text-muted">Read-only attendance records scoped by PostgreSQL RLS ({total} total).</p>
      </div>

      {canCreate && <RecordAttendanceForm />}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search member or event..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="present">Present</option>
          <option value="late">Late</option>
          <option value="excused">Excused</option>
          <option value="absent">Absent</option>
          <option value="online_exception">Online Exception</option>
        </select>
        <select name="period" defaultValue={sp.period ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All periods</option>
          {periods.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No attendance records">
          No attendance records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Checked In</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((a) => (
                <tr key={a.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{a.member_name}</p>
                    <p className="font-mono text-xs text-muted">{a.member_no}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">{a.event_title}</td>
                  <td className="px-4 py-3 text-xs text-muted">{a.period_name ?? "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {a.checked_in_at ? new Date(a.checked_in_at).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={a.status === "present" ? "ok" : "neutral"}>{a.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={`/portal/attendance?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Previous</Link>}
            {page < totalPages && <Link href={`/portal/attendance?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Next</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
