import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicAchievementBySlug } from "@/lib/supabase/repositories/public-cms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await fetchPublicAchievementBySlug(slug);
  if (res.status !== "ok" || !res.data) return { title: "Achievement" };
  return { title: res.data.title, description: res.data.description };
}

export default async function AchievementPublicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await fetchPublicAchievementBySlug(slug);

  if (res.status === "error") {
    return (
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        <Alert tone="error" title="Unable to load achievement">
          {res.message}
        </Alert>
      </section>
    );
  }
  if (!res.data) notFound();

  const a = res.data;
  return (
    <>
      <PublicPageHero
        eyebrow={`${a.year} · ${a.level}`}
        title={a.title}
        description={`${a.competition_name} · ${a.category}`}
      />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="dark">{a.result}</Badge>
            <Badge tone="neutral">Team: {a.team_name}</Badge>
          </div>
          <p className="text-[15px] text-ink">{a.description}</p>
        </div>
        <Link href="/achievements" className="text-xs font-bold text-muted hover:text-ink">
          ← All Achievements
        </Link>
      </section>
    </>
  );
}
