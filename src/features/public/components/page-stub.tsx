import Link from "next/link";
import { Construction } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PublicPageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-graphite-950 text-white">
      <div className="bg-schematic absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-300 px-4 py-12 sm:px-6 md:py-16">
        <p className="label-mono flex items-center gap-2 text-neutral-300">
          <span aria-hidden className="inline-block size-2 bg-signal-600" />
          {eyebrow}
        </p>
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[15px] text-neutral-300">{description}</p>}
        {children}
      </div>
    </section>
  );
}

/**
 * Honest placeholder for public pages scheduled in Phase 2.
 * It states what is planned rather than faking content.
 */
export function PublicPageStub({
  eyebrow,
  title,
  description,
  planned,
}: {
  eyebrow: string;
  title: string;
  description: string;
  planned: string[];
}) {
  return (
    <>
      <PublicPageHero eyebrow={eyebrow} title={title} description={description} />
      <section className="mx-auto max-w-300 px-4 py-12 sm:px-6">
        <div className="max-w-2xl rounded-lg border border-dashed border-line-strong bg-surface p-6">
          <div className="flex items-center gap-2 font-display text-sm font-bold">
            <Construction className="size-4 text-signal-600" /> This page is under construction
          </div>
          <p className="mt-2 text-[13px] text-muted">Scheduled for Phase 2 of the roadmap. Planned content:</p>
          <ul className="mt-3 space-y-1.5 text-[13px]">
            {planned.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1 shrink-0 bg-signal-600" />
                {item}
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" size="sm" className="mt-5">
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
