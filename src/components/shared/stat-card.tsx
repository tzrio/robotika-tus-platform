import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  /** Secondary line, e.g. "of 62 registered" */
  caption?: string;
  /** Trend; positive = up. `good` states whether that direction is favourable. */
  delta?: { value: string; direction: "up" | "down"; good?: boolean };
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}

export function StatCard({ label, value, caption, delta, icon: Icon, className }: StatCardProps) {
  const DeltaIcon = delta?.direction === "down" ? ArrowDownRight : ArrowUpRight;
  return (
    <div className={cn("rounded-lg border border-line bg-surface p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="label-mono text-muted">{label}</p>
        {Icon && <Icon aria-hidden className="size-4 text-charcoal-400" />}
      </div>
      <p className="tabular mt-2 font-display text-2xl font-extrabold leading-none">{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-semibold",
              delta.good === false ? "text-signal-700" : "text-ok-700",
            )}
          >
            <DeltaIcon aria-hidden className="size-3.5" />
            {delta.value}
          </span>
        )}
        {caption && <span>{caption}</span>}
      </div>
    </div>
  );
}
