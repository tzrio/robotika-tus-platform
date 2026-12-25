import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/ui/feedback";
import { PublicPageHero } from "@/features/public/components/page-stub";
import { fetchPublicDivisions } from "@/lib/supabase/repositories/public-cms";

export const metadata: Metadata = { title: "Divisions" };
export const dynamic = "force-dynamic";

export default async function DivisionsPage() {
  const res = await fetchPublicDivisions();

  return (
    <>
      <PublicPageHero
        eyebrow="Divisions"
        title="Four divisions, one integrated system"
        description="Every robot we build depends on software, mechanical and electrical engineering — supported by Kominfo for documentation and administration."
      />
      <section className="mx-auto max-w-300 space-y-px px-4 py-12 sm:px-6">
        {res.status === "error" ? (
          <Alert tone="error" title="Unable to load divisions">
            {res.message}
          </Alert>
        ) : res.data.length === 0 ? (
          <Alert tone="info" title="No divisions published yet">
            Active division profiles will appear here once published in the RMS.
          </Alert>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {res.data.map((d) => (
              <article key={d.id} id={d.slug} className="grid gap-4 p-6 md:grid-cols-[180px_1fr_auto] md:items-start">
                <div>
                  <p className="label-mono text-signal-600">{d.code}</p>
                  <h2 className="mt-1 font-display text-xl font-extrabold">{d.name}</h2>
                </div>
                <div>
                  <p className="text-[15px] text-muted">{d.description}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {(d.expertise ?? []).map((e) => (
                      <li
                        key={e}
                        className="rounded-sm border border-line-strong bg-neutral-100 px-2 py-0.5 text-xs font-semibold"
                      >
                        {e}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href={`/divisions/${d.slug}`}
                  className="group inline-flex items-center gap-1 text-[13px] font-bold hover:text-signal-600"
                >
                  Details <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
