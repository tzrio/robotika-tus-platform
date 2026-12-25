"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { OrgEvent } from "@/types";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function EventsCalendar({ events }: { events: OrgEvent[] }) {
  // Default to January 2027 where the mock period 2027 events live.
  const [cursor, setCursor] = React.useState(() => new Date(2027, 0, 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Monday = 0 … Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;

  const cells: (number | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  function eventsForDay(day: number) {
    return events.filter((e) => {
      const d = new Date(e.startsAt);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });
  }

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-display text-sm font-bold">{monthLabel}</h2>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date(2027, 0, 1))}>
            Jan 2027
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-line bg-neutral-100/70">
        {weekDays.map((w) => (
          <div key={w} className="label-mono px-2 py-2 text-center text-muted">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-line">
        {cells.map((day, idx) => {
          const dayEvents = day ? eventsForDay(day) : [];
          return (
            <div key={idx} className={cn("min-h-24 p-1.5 sm:p-2", !day && "bg-canvas/60")}>
              {day && (
                <>
                  <p className="tabular text-xs font-semibold text-muted">{day}</p>
                  <ul className="mt-1 space-y-1">
                    {dayEvents.map((e) => (
                      <li key={e.id}>
                        <Link
                          href={`/portal/events/${e.id}`}
                          className="block truncate rounded-sm border-l-2 border-signal-600 bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold text-ink hover:bg-graphite-900 hover:text-white"
                          title={e.title}
                        >
                          {e.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
