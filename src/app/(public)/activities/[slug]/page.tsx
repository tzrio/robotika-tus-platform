import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicEventBySlug } from "@/lib/supabase/repositories/public-cms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await fetchPublicEventBySlug(slug);
  if (res.status !== "ok" || !res.data) return { title: "Activity" };
  return { title: res.data.title, description: res.data.description };
}

export default async function ActivityPublicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await fetchPublicEventBySlug(slug);

  if (res.status === "error") {
    return (
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        <Alert tone="error" title="Unable to load activity">
          {res.message}
        </Alert>
      </section>
    );
  }
  if (!res.data) notFound();

  const ev = res.data;
  return (
    <>
      <PublicPageHero eyebrow={ev.type} title={ev.title} description={ev.description} />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone={ev.status === "completed" ? "ok" : "neutral"}>{ev.status}</Badge>
            <Badge tone="neutral">{ev.is_online ? "Online" : ev.location}</Badge>
          </div>
          <p className="font-mono text-xs text-muted">
            {new Date(ev.starts_at).toLocaleString("id-ID")}
            {ev.ends_at ? ` — ${new Date(ev.ends_at).toLocaleString("id-ID")}` : ""}
          </p>
          <p className="text-sm text-ink">{ev.description}</p>
        </div>
        <Link href="/activities" className="text-xs font-bold text-muted hover:text-ink">
          ← All Activities
        </Link>
      </section>
    </>
  );
}
