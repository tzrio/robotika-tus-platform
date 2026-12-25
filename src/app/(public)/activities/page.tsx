import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicEvents } from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "Activities" };
export const dynamic = "force-dynamic";

export default async function ActivitiesPage() {
  const res = await fetchPublicEvents();

  return (
    <>
      <PublicPageHero
        eyebrow="Activities"
        title="Events, workshops and lab sessions"
        description="Published public activities from the Robotika TUS Management System."
      />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        {res.status === "error" ? (
          <Alert tone="error" title="Unable to load activities">
            {res.message}
          </Alert>
        ) : res.data.length === 0 ? (
          <Alert tone="info" title="No public activities published yet">
            Upcoming workshops, lab sessions, and public events will appear here once published in the RMS.
          </Alert>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {res.data.map((ev) => (
              <article key={ev.id} className="flex flex-col rounded-lg border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="label-mono text-signal-600">{ev.type}</span>
                  <Badge tone={ev.status === "completed" ? "ok" : "neutral"}>{ev.status}</Badge>
                </div>
                <h2 className="mt-2 font-display text-lg font-extrabold text-ink">{ev.title}</h2>
                <p className="mt-1 line-clamp-2 text-[13px] text-muted">{ev.description}</p>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                  <span>{ev.is_online ? "Online" : ev.location}</span>
                  <span className="font-mono">{new Date(ev.starts_at).toLocaleDateString("id-ID")}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
