"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { allPortalItems } from "@/components/navigation/portal-nav";
import type { PortalSessionUser } from "@/components/navigation/portal-shell";
import { can } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

/** "Go to…" palette: filters portal pages the current role may see. Opens with the button or Ctrl/⌘+K. */
export function GlobalSearch({ sessionUser }: { sessionUser?: PortalSessionUser }) {
  const router = useRouter();
  const role = sessionUser?.primaryRoleKey ?? "anggota";
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPortalItems
      .filter((i) => can(role, i.permission))
      .filter((i) => !q || `${i.label} ${i.summary}`.toLowerCase().includes(q));
  }, [query, role]);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setQuery("");
      setIndex(0);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[index]) {
      e.preventDefault();
      go(results[index].href);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="hidden w-52 justify-start font-medium text-muted md:inline-flex"
        onClick={() => setOpen(true)}
      >
        <Search /> Go to…
        <kbd className="label-mono ml-auto rounded-sm border border-line-strong px-1 !text-[10px]">Ctrl K</kbd>
      </Button>
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Search pages" onClick={() => setOpen(true)}>
        <Search />
      </Button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title="Go to page" description="Search portal pages available to your role." top size="md">
          <div className="border-b border-line px-4 py-2.5">
            <label htmlFor="portal-search" className="sr-only">
              Search pages
            </label>
            <input
              id="portal-search"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search pages, e.g. “letters”"
              className="w-full bg-transparent text-sm outline-none placeholder:text-charcoal-400"
            />
          </div>
          <ul role="listbox" aria-label="Pages" className="max-h-72 overflow-y-auto p-1">
            {results.length === 0 && (
              <li className="px-3 py-6 text-center text-[13px] text-muted">No pages match “{query}”.</li>
            )}
            {results.map((item, i) => {
              const Icon = item.icon;
              return (
                <li key={item.href} role="option" aria-selected={i === index}>
                  <button
                    type="button"
                    onClick={() => go(item.href)}
                    onMouseEnter={() => setIndex(i)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px]",
                      i === index && "bg-neutral-100",
                    )}
                  >
                    <Icon className="size-4 text-muted" />
                    <span className="flex-1">
                      <span className="block font-bold">{item.label}</span>
                      <span className="block text-xs text-muted">{item.summary}</span>
                    </span>
                    {i === index && <CornerDownLeft className="size-3.5 text-muted" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
