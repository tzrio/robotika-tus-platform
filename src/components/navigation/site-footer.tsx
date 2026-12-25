import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { Wordmark } from "@/components/shared/logo";
import { siteConfig } from "@/lib/config/site";

export function SiteFooter() {
  return (
    <footer className="bg-graphite-950 text-neutral-300">
      <div className="mx-auto grid max-w-300 gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark inverted />
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-neutral-300/80">
            The robotics student organization of {siteConfig.institution}. Four divisions, one goal: build working
            machines and the engineers behind them.
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="label-mono mb-3 text-charcoal-400">Explore</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
            {siteConfig.nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/login" className="hover:text-white">
                Member portal
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <p className="label-mono mb-3 text-charcoal-400">Contact</p>
          <ul className="space-y-2 text-[13px]">
            <li className="flex gap-2">
              <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-signal-500" />
              <a href={`mailto:${siteConfig.contact.email}`} className="hover:text-white">
                {siteConfig.contact.email}
              </a>
            </li>
            <li className="flex gap-2">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-signal-500" />
              <span>{siteConfig.contact.address}</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-300 flex-col gap-1 px-4 py-4 text-xs text-charcoal-400 sm:flex-row sm:justify-between sm:px-6">
          <p>
            © {siteConfig.period} {siteConfig.name} · {siteConfig.institution}
          </p>
          <p className="label-mono !text-[10px]">Management period {siteConfig.period}</p>
        </div>
      </div>
    </footer>
  );
}
