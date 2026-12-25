import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicDivisionBySlug } from "@/lib/supabase/repositories/public-cms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await fetchPublicDivisionBySlug(slug);
  if (res.status !== "ok" || !res.data) return { title: "Division" };
  return { title: res.data.name, description: res.data.tagline || res.data.description };
}

export default async function DivisionPublicDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await fetchPublicDivisionBySlug(slug);

  if (res.status === "error") {
    return (
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        <Alert tone="error" title="Unable to load division">
          {res.message}
        </Alert>
      </section>
    );
  }
  if (!res.data) notFound();

  const d = res.data;
  return (
    <>
      <PublicPageHero eyebrow={d.code} title={d.name} description={d.tagline || d.description} />
      <section className="mx-auto max-w-300 space-y-6 px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <p className="text-[15px] text-ink">{d.description}</p>
          {d.responsibilities.length > 0 && (
            <div>
              <h2 className="font-display text-base font-bold">Responsibilities</h2>
              <ul className="mt-2 list-disc pl-5 text-sm text-muted space-y-1">
                {d.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {d.expertise.length > 0 && (
            <div>
              <h2 className="font-display text-base font-bold">Technical Expertise</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {d.expertise.map((e) => (
                  <span key={e} className="rounded-sm border border-line-strong bg-neutral-100 px-2 py-0.5 text-xs font-semibold">
                    {e}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <Link href="/divisions" className="text-xs font-bold text-muted hover:text-ink">
          ← All Divisions
        </Link>
      </section>
    </>
  );
}
