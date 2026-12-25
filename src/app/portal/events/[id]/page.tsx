import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchEventDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Event Detail" };

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchEventDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>events.read</code>) to view this event.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load event">
        {res.message}
      </Alert>
    );
  }

  const ev = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{ev.type}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{ev.title}</h1>
        </div>
        <Link href="/portal/events" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Events
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={ev.status === "completed" ? "ok" : "neutral"}>{ev.status}</Badge>
          <Badge tone="neutral">{ev.is_online ? "Online" : ev.location}</Badge>
          {ev.division_name && <Badge tone="neutral">{ev.division_name}</Badge>}
        </div>
        <p className="text-sm text-ink">{ev.description || "No description."}</p>
        <p className="font-mono text-xs text-muted">
          Starts: {new Date(ev.starts_at).toLocaleString("id-ID")}
          {ev.ends_at ? ` · Ends: ${new Date(ev.ends_at).toLocaleString("id-ID")}` : ""}
        </p>
      </div>
    </div>
  );
}
