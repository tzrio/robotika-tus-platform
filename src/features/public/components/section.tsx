import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Section({
  id,
  eyebrow,
  title,
  description,
  action,
  tone = "light",
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: { label: string; href: string };
  tone?: "light" | "white";
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cn("border-b border-line", tone === "white" ? "bg-surface" : "bg-canvas")}>
      <div className="mx-auto max-w-300 px-4 py-14 sm:px-6 md:py-16">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="label-mono mb-2 text-signal-600">{eyebrow}</p>
            <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h2>
            {description && <p className="mt-2 text-[15px] text-muted">{description}</p>}
          </div>
          {action && (
            <Link
              href={action.href}
              className="group inline-flex shrink-0 items-center gap-1.5 text-[13px] font-bold text-ink hover:text-signal-600"
            >
              {action.label}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}
