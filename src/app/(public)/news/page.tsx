import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicNews } from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "News" };
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const res = await fetchPublicNews();

  return (
    <>
      <PublicPageHero
        eyebrow="News & Announcements"
        title="Updates from Robotika TUS"
        description="Published announcements, recruitment updates and technical recaps from the RMS CMS."
      />
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        {res.status === "error" ? (
          <Alert tone="error" title="Unable to load news">
            {res.message}
          </Alert>
        ) : res.data.length === 0 ? (
          <Alert tone="info" title="No news published yet">
            Official announcements and updates will appear here once published in the RMS.
          </Alert>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {res.data.map((article) => (
              <article key={article.id} className="flex flex-col rounded-lg border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="label-mono text-signal-600">{article.category}</span>
                  {article.featured && <Badge tone="dark">Featured</Badge>}
                </div>
                <h2 className="mt-2 font-display text-lg font-extrabold text-ink">{article.title}</h2>
                <p className="mt-1 line-clamp-3 text-[13px] text-muted">{article.excerpt}</p>
                <div className="mt-4 border-t border-line pt-3 font-mono text-xs text-muted">
                  {article.published_at ? new Date(article.published_at).toLocaleDateString("id-ID") : "-"}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
