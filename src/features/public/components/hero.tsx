import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RobotArmDiagram } from "./robot-arm-diagram";
import { siteConfig } from "@/lib/config/site";

export function Hero({ divisionCount }: { divisionCount: number }) {
  return (
    <section className="relative overflow-hidden bg-graphite-950 text-white">
      <div className="bg-schematic absolute inset-0" aria-hidden />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_30%,transparent_30%,var(--color-graphite-950)_85%)]"
      />
      <div className="relative mx-auto grid max-w-300 items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="label-mono flex items-center gap-2 text-neutral-300">
            <span className="inline-block size-2 bg-signal-600" aria-hidden />
            {siteConfig.name} · {siteConfig.institution} · {siteConfig.period}
          </p>
          <h1 className="mt-5 text-[2.25rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            We design, build
            <br />
            and test <span className="text-signal-500">robots.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-300">
            Robotika TUS brings students together across software, mechanical and electrical engineering to turn ideas
            into machines that work — and to grow the engineers who build them.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/recruitment">
                <UserPlus /> Join Robotika TUS
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline-dark">
              <Link href="/divisions">
                Explore divisions <ArrowRight />
              </Link>
            </Button>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 divide-x divide-white/15 border-y border-white/15 py-4">
            {[
              [String(divisionCount).padStart(2, "0"), "Divisions"],
              ["03", "Engineering disciplines"],
              [siteConfig.period, "Management period"],
            ].map(([value, label]) => (
              <div key={label} className="px-4 first:pl-0">
                <dt className="label-mono !text-[10px] text-charcoal-400">{label}</dt>
                <dd className="tabular mt-1 font-display text-2xl font-extrabold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="crosshair relative hidden rounded-sm border border-white/15 bg-graphite-900/60 p-2 lg:block">
          <RobotArmDiagram className="h-auto w-full" />
        </div>
      </div>
    </section>
  );
}
