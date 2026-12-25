import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/* ---------- Alert ---------- */
const alertVariants = cva("flex gap-3 rounded-md border px-3.5 py-3 text-[13px]", {
  variants: {
    tone: {
      info: "border-info-700/25 bg-info-100 text-info-700",
      ok: "border-ok-700/25 bg-ok-100 text-ok-700",
      warn: "border-warn-700/25 bg-warn-100 text-warn-700",
      error: "border-signal-600/30 bg-signal-100 text-signal-700",
    },
  },
  defaultVariants: { tone: "info" },
});

const alertIcons = { info: Info, ok: CheckCircle2, warn: AlertTriangle, error: XCircle } as const;

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  title?: string;
  children?: React.ReactNode;
  className?: string;
} & VariantProps<typeof alertVariants>) {
  const Icon = alertIcons[tone ?? "info"];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn(alertVariants({ tone }), className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "text-ink/80")}>{children}</div>}
      </div>
    </div>
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-neutral-200", className)} {...props} />;
}

/* ---------- Progress ---------- */
export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-sm bg-neutral-200", className)}
    >
      <div className="h-full bg-graphite-900" style={{ width: `${clamped}%` }} />
    </div>
  );
}
