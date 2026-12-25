import * as React from "react";
import { cn } from "@/lib/utils";

/** Scroll container + table. Use `DataTable` (shared) for sorting/search/pagination. */
export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full border-collapse text-[13px]", className)} {...props} />
    </div>
  );
}

export function THead(props: React.ComponentProps<"thead">) {
  return <thead {...props} />;
}

export function TBody(props: React.ComponentProps<"tbody">) {
  return <tbody className="divide-y divide-line" {...props} />;
}

export function TR({ className, ...props }: React.ComponentProps<"tr">) {
  return <tr className={cn("hover:bg-neutral-100/60", className)} {...props} />;
}

export function TH({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      className={cn(
        "label-mono whitespace-nowrap border-b border-line-strong bg-neutral-100/70 px-3 py-2.5 text-left font-semibold text-muted",
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("h-10 px-3 py-2 align-middle", className)} {...props} />;
}
