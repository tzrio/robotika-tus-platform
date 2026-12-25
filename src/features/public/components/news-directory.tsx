"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form-controls";
import { formatDate } from "@/lib/utils";
import type { PublicNewsItem } from "@/types";

export function NewsDirectory({ articles }: { articles: PublicNewsItem[] }) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");

  const categories = Array.from(new Set(articles.map((a) => a.category)));
  const q = query.trim().toLowerCase();

  const filtered = articles.filter((a) => {
    if (category !== "all" && a.category !== category) return false;
    if (q && !`${a.title} ${a.excerpt} ${a.category}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const featured = filtered.find((a) => a.featured);
  const rest = featured ? filtered.filter((a) => a.id !== featured.id) : filtered;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:max-w-xs sm:flex-1">
          <Input
            type="search"
            aria-label="Search news"
            placeholder="Search news & announcements…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="w-44">
          <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No articles match your search" description="Try another keyword or category." compact />
      ) : (
        <div className="space-y-6">
          {featured && (
            <Link
              href={`/news/${featured.slug}`}
              className="group block rounded-lg border border-graphite-900 bg-graphite-950 p-6 text-white transition-colors hover:bg-graphite-900"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone="signal">Featured · {featured.category}</Badge>
                <time dateTime={featured.publishedAt} className="label-mono text-neutral-300">
                  {formatDate(featured.publishedAt)}
                </time>
              </div>
              <h2 className="mt-4 font-display text-xl font-extrabold sm:text-2xl group-hover:text-signal-500">
                {featured.title}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-neutral-300">{featured.excerpt}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-white">
                Read article <ArrowRight className="size-3.5" />
              </span>
            </Link>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rest.map((n) => (
              <Link
                key={n.id}
                href={`/news/${n.slug}`}
                className="group flex flex-col rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="outline">{n.category}</Badge>
                  <time dateTime={n.publishedAt} className="label-mono !text-[10px] text-muted">
                    {formatDate(n.publishedAt)}
                  </time>
                </div>
                <h3 className="mt-4 font-display text-base font-extrabold leading-snug group-hover:text-signal-600">
                  {n.title}
                </h3>
                <p className="mt-2 flex-1 text-[13px] text-muted">{n.excerpt}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold">
                  Read more <ArrowRight className="size-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
