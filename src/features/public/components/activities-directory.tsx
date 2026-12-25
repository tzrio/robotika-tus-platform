"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form-controls";
import { formatDate } from "@/lib/utils";
import type { PublicActivity } from "@/types";

export function ActivitiesDirectory({ activities }: { activities: PublicActivity[] }) {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "upcoming" | "completed">("all");
  const [typeFilter, setTypeFilter] = React.useState("all");

  const types = Array.from(new Set(activities.map((a) => a.type)));
  const q = query.trim().toLowerCase();

  const filtered = activities.filter((a) => {
    if (statusFilter === "upcoming" && !a.upcoming) return false;
    if (statusFilter === "completed" && a.upcoming) return false;
    if (typeFilter !== "all" && a.type !== typeFilter) return false;
    if (q && !`${a.title} ${a.summary} ${a.location} ${a.division ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:max-w-xs sm:flex-1">
          <Input
            type="search"
            aria-label="Search activities"
            placeholder="Search activities, locations…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="w-40">
            <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | "upcoming" | "completed")}>
              <option value="all">All statuses</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
            </Select>
          </div>
          <div className="w-40">
            <Select aria-label="Filter by category" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All categories</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No activities match your filters" description="Try clearing the search or selecting another category." compact />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => (
            <Link
              key={a.id}
              href={`/activities/${a.slug}`}
              className="group flex flex-col rounded-lg border border-line bg-surface p-5 transition-colors hover:border-graphite-900"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone={a.upcoming ? "signal" : "neutral"}>{a.upcoming ? "Upcoming" : "Completed"}</Badge>
                <Badge tone="outline">{a.type}</Badge>
              </div>
              <h2 className="mt-4 font-display text-base font-extrabold leading-snug group-hover:text-signal-600">{a.title}</h2>
              <p className="mt-2 line-clamp-3 flex-1 text-[13px] text-muted">{a.summary}</p>
              <div className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-muted">
                <p className="tabular flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 text-signal-600" /> {formatDate(a.date)}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-signal-600" /> {a.location}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold">
                View details <ArrowRight className="size-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
