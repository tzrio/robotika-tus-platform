"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Menu, X } from "lucide-react";
import { Wordmark } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  // Close the mobile menu after navigation.
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(false));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-graphite-950/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-300 items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Robotika TUS – home">
          <Wordmark inverted />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
          {siteConfig.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "relative rounded-md px-3 py-2 text-[13px] font-semibold text-neutral-300 transition-colors hover:text-white",
                isActive(item.href) &&
                  "text-white after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:bg-signal-600",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline-dark" size="sm" className="hidden sm:inline-flex">
            <Link href="/login">
              <LogIn /> Member portal
            </Link>
          </Button>
          <Button
            variant="ghost-dark"
            size="icon"
            className="lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-white/10 bg-graphite-950 lg:hidden">
          <ul className="mx-auto max-w-300 px-4 py-2 sm:px-6">
            {siteConfig.nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between border-b border-white/5 py-3 text-sm font-semibold text-neutral-300",
                    isActive(item.href) && "text-white",
                  )}
                >
                  {item.label}
                  {isActive(item.href) && <span className="size-1.5 bg-signal-600" />}
                </Link>
              </li>
            ))}
            <li className="py-3">
              <Button asChild variant="primary" className="w-full">
                <Link href="/login">
                  <LogIn /> Member portal
                </Link>
              </Button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
