import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchEventsDirectory } from "@/lib/supabase/repositories/operational-rms";
import { CreateEventForm } from "./event-mutation-controls";

export const metadata: Metadata = { title: "Events" };

export default async function PortalEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, canCreate] = await Promise.all([
    fetchEventsDirectory({ q: sp.q, status: sp.status, type: sp.type, page, pageSize: 20 }),
    checkServerPermission("events.create"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>events.read</code>) to view events.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load events">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Operations</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Events</h1>
        <p className="mt-1 text-sm text-muted">Live event schedule scoped by PostgreSQL RLS ({total} total).</p>
      </div>

      {canCreate && <CreateEventForm />}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search title or location..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="planned">Planned</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          name="type"
          defaultValue={sp.type ?? ""}
          placeholder="Event type..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No events found">
          No event records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((e) => (
                <tr key={e.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{e.title}</p>
                    {e.division_name && <p className="text-xs text-muted">{e.division_name}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{e.type}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{new Date(e.starts_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-xs text-muted">{e.is_online ? `Online · ${e.location}` : e.location}</td>
                  <td className="px-4 py-3">
                    <Badge tone={e.status === "ongoing" || e.status === "completed" ? "ok" : "neutral"}>{e.status}</Badge>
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
            {page > 1 && <Link href={`/portal/events?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Previous</Link>}
            {page < totalPages && <Link href={`/portal/events?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 font-bold text-ink">Next</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
