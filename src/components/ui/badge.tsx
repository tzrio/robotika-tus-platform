import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "border-line-strong bg-neutral-100 text-graphite-700",
        signal: "border-signal-600/30 bg-signal-100 text-signal-700",
        ok: "border-ok-700/25 bg-ok-100 text-ok-700",
        warn: "border-warn-700/25 bg-warn-100 text-warn-700",
        info: "border-info-700/25 bg-info-100 text-info-700",
        dark: "border-graphite-900 bg-graphite-900 text-white",
        outline: "border-line-strong bg-transparent text-muted",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export interface BadgeProps extends React.ComponentProps<"span">, VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, tone, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
