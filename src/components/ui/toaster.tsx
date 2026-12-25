"use client";

import { Toaster as Sonner } from "sonner";

/** App-wide toast host. Trigger with `toast.success(...)` from "sonner". */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!rounded-lg !border !border-line !bg-surface !text-ink !shadow-[var(--shadow-pop)] !font-sans !text-[13px]",
          description: "!text-muted",
        },
      }}
    />
  );
}
