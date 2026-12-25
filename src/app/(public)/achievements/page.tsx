import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicAchievements } from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "Achievements" };
export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const res = await fetchPublicAchievements();

  return (
    <>
      <PublicPageHero
        eyebrow="Achievements"
        title="Competitions, awards and project milestones"
        description="Verified Robotika TUS competition results and robotics project milestones published from the RMS."
      />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        {res.status === "error" ? (
          <Alert tone="error" title="Unable to load achievements">
            {res.message}
          </Alert>
        ) : res.data.length === 0 ? (
          <Alert tone="info" title="No achievements published yet">
            Verified competition results and awards will appear here once confirmed and published by leadership.
          </Alert>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {res.data.map((a) => (
              <article key={a.id} className="flex flex-col rounded-lg border border-line bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="size-4 text-signal-600" />
                    <span className="label-mono text-muted">
                      {a.year} · {a.level}
                    </span>
                  </div>
                  <Badge tone="dark">{a.result}</Badge>
                </div>
                <h2 className="mt-3 font-display text-lg font-extrabold text-ink">{a.title}</h2>
                <p className="mt-1 text-xs font-semibold text-muted">
                  {a.competition_name} · {a.category}
                </p>
                <p className="mt-2 line-clamp-2 text-[13px] text-muted">{a.description}</p>
                <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
                  Team: <strong className="text-ink">{a.team_name}</strong>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
