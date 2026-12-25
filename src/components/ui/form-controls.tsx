import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const controlBase =
  "w-full rounded-md border bg-surface px-3 text-sm text-ink placeholder:text-charcoal-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal-600 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-muted";

type InvalidProp = { invalid?: boolean };

export function Input({ className, invalid, ...props }: React.ComponentProps<"input"> & InvalidProp) {
  return (
    <input
      className={cn(controlBase, "h-9", invalid ? "border-signal-600" : "border-line-strong", className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function Textarea({ className, invalid, ...props }: React.ComponentProps<"textarea"> & InvalidProp) {
  return (
    <textarea
      className={cn(controlBase, "min-h-24 py-2", invalid ? "border-signal-600" : "border-line-strong", className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

/** Native select styled to the system. Native selects give the best mobile UX and accessibility. */
export function Select({ className, invalid, children, ...props }: React.ComponentProps<"select"> & InvalidProp) {
  return (
    <div className="relative">
      <select
        className={cn(
          controlBase,
          "h-9 appearance-none pr-9",
          invalid ? "border-signal-600" : "border-line-strong",
          className,
        )}
        aria-invalid={invalid || undefined}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-[13px] font-semibold text-ink", className)} {...props} />;
}

interface FieldProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

/** Label + control + hint/error. Pass the control as children and wire `id` to `htmlFor`. */
export function Field({ label, htmlFor, required, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span aria-hidden className="ml-0.5 text-signal-600">
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-signal-700">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
