"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/shared/logo";
import { Badge } from "@/components/ui/badge";
import { portalNav } from "@/components/navigation/portal-nav";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { roleLabels } from "@/lib/rbac/permissions";
import { cn, initials } from "@/lib/utils";

/** Sidebar body, shared by the desktop rail and the mobile drawer. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { role, persona } = useMockSession();

  const groups = portalNav
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden && can(role, i.permission)) }))
    .filter((g) => g.items.length > 0);

  const isActive = (href: string) => (href === "/portal" ? pathname === href : pathname.startsWith(href));

  return (
    <div className="flex h-full flex-col bg-graphite-950 text-neutral-300">
      <div className="flex h-14 shrink-0 items-center border-b border-white/10 px-4">
        <Link href="/portal" onClick={onNavigate} aria-label="Robotika Management System – dashboard">
          <Wordmark inverted />
        </Link>
      </div>

      <nav aria-label="Portal" className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="label-mono mb-1 px-2.5 !text-[10px] text-charcoal-400">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-semibold transition-colors hover:bg-white/5 hover:text-white",
                        active &&
                          "bg-white/8 text-white before:absolute before:inset-y-1.5 before:-left-2 before:w-0.75 before:bg-signal-600",
                      )}
                    >
                      <Icon aria-hidden className={cn("size-4", active ? "text-signal-500" : "text-charcoal-400")} />
                      <span className="flex-1">{item.label}</span>
                      {!item.implemented && (
                        <span className="label-mono !text-[9px] text-charcoal-400" title="Module not built yet">
                          soon
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-md bg-white/5 p-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-graphite-700 text-xs font-bold text-white">
            {initials(persona.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{persona.name}</p>
            <p className="truncate text-[11px] text-charcoal-400">{roleLabels[role]}</p>
          </div>
          <Badge tone="warn" className="!text-[9px]" title="Simulated role — not real authentication">
            MOCK
          </Badge>
        </div>
      </div>
    </div>
  );
}
