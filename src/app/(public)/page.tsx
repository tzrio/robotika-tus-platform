import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Hero } from "@/features/public/components/hero";
import { Section } from "@/features/public/components/section";
import {
  fetchPublicAchievements,
  fetchPublicDivisions,
  fetchPublicEvents,
  fetchPublicNews,
} from "@/lib/supabase/repositories/public-cms";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [divisionsRes, eventsRes, newsRes, achievementsRes] = await Promise.all([
    fetchPublicDivisions(),
    fetchPublicEvents(),
    fetchPublicNews(),
    fetchPublicAchievements(),
  ]);

  const divisions = divisionsRes.status === "ok" ? divisionsRes.data : [];
  const events = eventsRes.status === "ok" ? eventsRes.data.slice(0, 4) : [];
  const news = newsRes.status === "ok" ? newsRes.data.slice(0, 3) : [];
  const achievements = achievementsRes.status === "ok" ? achievementsRes.data.slice(0, 4) : [];

  return (
    <>
      <Hero divisionCount={divisions.length} />

      <Section
        eyebrow="Divisions"
        title="Four specialized divisions"
        description="Integrated engineering and organizational units powering Robotika TUS."
      >
        {divisionsRes.status === "error" ? (
          <Alert tone="error" title="Unable to load divisions">
            {divisionsRes.message}
          </Alert>
        ) : divisions.length === 0 ? (
          <Alert tone="info" title="No divisions published yet">
            Division profiles will appear once published in the RMS.
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {divisions.map((d) => (
              <Link
                key={d.id}
                href={`/divisions/${d.slug}`}
                className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900"
              >
                <p className="label-mono text-signal-600">{d.code}</p>
                <h3 className="mt-1 font-display text-lg font-extrabold group-hover:text-signal-600">{d.name}</h3>
                <p className="mt-2 line-clamp-3 text-xs text-muted">{d.tagline || d.description}</p>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Section
        eyebrow="Activities"
        title="Recent & upcoming activities"
        description="Published public workshops, lab sessions, and events."
      >
        {eventsRes.status === "error" ? (
          <Alert tone="error" title="Unable to load activities">
            {eventsRes.message}
          </Alert>
        ) : events.length === 0 ? (
          <Alert tone="info" title="No public activities yet">
            Upcoming public activities will appear here once published.
          </Alert>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((ev) => (
              <Link
                key={ev.id}
                href={`/activities/${ev.slug}`}
                className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="label-mono text-signal-600">{ev.type}</span>
                  <Badge tone={ev.status === "completed" ? "ok" : "neutral"}>{ev.status}</Badge>
                </div>
                <h3 className="mt-2 font-display text-base font-extrabold group-hover:text-signal-600">{ev.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{ev.description}</p>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Section
        eyebrow="News & Achievements"
        title="Latest updates"
        description="Official news and verified competition results published from the RMS."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">News</h3>
              <Link href="/news" className="inline-flex items-center gap-1 text-xs font-bold hover:text-signal-600">
                All News <ArrowRight className="size-3.5" />
              </Link>
            </div>
            {news.length === 0 ? (
              <Alert tone="info" title="No news published yet">
                Official announcements will appear once published.
              </Alert>
            ) : (
              news.map((n) => (
                <Link
                  key={n.id}
                  href={`/news/${n.slug}`}
                  className="block rounded-lg border border-line bg-surface p-4 hover:border-graphite-900"
                >
                  <p className="label-mono text-signal-600">{n.category}</p>
                  <p className="mt-1 font-semibold text-ink">{n.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{n.excerpt}</p>
                </Link>
              ))
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Achievements</h3>
              <Link href="/achievements" className="inline-flex items-center gap-1 text-xs font-bold hover:text-signal-600">
                All Achievements <ArrowRight className="size-3.5" />
              </Link>
            </div>
            {achievements.length === 0 ? (
              <Alert tone="info" title="No achievements published yet">
                Verified competition results will appear once published.
              </Alert>
            ) : (
              achievements.map((a) => (
                <Link
                  key={a.id}
                  href={`/achievements/${a.slug}`}
                  className="block rounded-lg border border-line bg-surface p-4 hover:border-graphite-900"
                >
                  <p className="label-mono text-muted">
                    {a.year} · {a.level}
                  </p>
                  <p className="mt-1 font-semibold text-ink">{a.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {a.result} · {a.team_name}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
