import * as React from "react";
import { AlertOctagon, Inbox, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StateProps {
  title: string;
  description?: string;
  action?: { label: string; onClick?: () => void; href?: string };
  className?: string;
  compact?: boolean;
}

function StateShell({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
  tone = "muted",
}: StateProps & { icon: React.ComponentType<{ className?: string }>; tone?: "muted" | "error" }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface text-center",
        compact ? "px-4 py-8" : "px-6 py-14",
        className,
      )}
    >
      <div
        className={cn(
          "mb-3 flex size-10 items-center justify-center rounded-md",
          tone === "error" ? "bg-signal-100 text-signal-700" : "bg-neutral-100 text-charcoal-500",
        )}
      >
        <Icon className="size-5" />
      </div>
      <p className="font-display text-sm font-bold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted">{description}</p>}
      {action &&
        (action.href ? (
          <Button asChild variant="outline" size="sm" className="mt-4">
            <a href={action.href}>{action.label}</a>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="mt-4" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
    </div>
  );
}

export function EmptyState(props: StateProps) {
  return <StateShell icon={Inbox} {...props} />;
}

export function ErrorState({ title = "Something went wrong", ...props }: Partial<StateProps>) {
  return <StateShell icon={AlertOctagon} tone="error" title={title} {...props} />;
}

export function PermissionRestricted({
  title = "Access restricted",
  description = "Your role does not have permission to view this content. Contact an administrator if you believe this is a mistake.",
  ...props
}: Partial<StateProps>) {
  return <StateShell icon={Lock} title={title} description={description} {...props} />;
}
