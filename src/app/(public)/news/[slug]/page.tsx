import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicNewsBySlug } from "@/lib/supabase/repositories/public-cms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await fetchPublicNewsBySlug(slug);
  if (res.status !== "ok" || !res.data) return { title: "News" };
  return { title: res.data.title, description: res.data.excerpt };
}

export default async function NewsPublicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await fetchPublicNewsBySlug(slug);

  if (res.status === "error") {
    return (
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        <Alert tone="error" title="Unable to load article">
          {res.message}
        </Alert>
      </section>
    );
  }
  if (!res.data) notFound();

  const a = res.data;
  const paragraphs = Array.isArray(a.body) ? a.body.filter((p): p is string => typeof p === "string") : [];

  return (
    <>
      <PublicPageHero eyebrow={a.category} title={a.title} description={a.excerpt} />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        <article className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <p className="font-mono text-xs text-muted">
            Published: {a.published_at ? new Date(a.published_at).toLocaleDateString("id-ID") : "-"}
          </p>
          {paragraphs.length > 0 ? (
            paragraphs.map((p, idx) => (
              <p key={idx} className="text-[15px] leading-relaxed text-ink">
                {p}
              </p>
            ))
          ) : (
            <p className="text-[15px] leading-relaxed text-ink">{a.excerpt}</p>
          )}
        </article>
        <Link href="/news" className="text-xs font-bold text-muted hover:text-ink">
          ← All News
        </Link>
      </section>
    </>
  );
}
