import { cn } from "@/lib/utils";

/** Robotika TUS mark: a two-link arm over a base, with a signal-red joint. Replace with the official logo when available. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} role="img" aria-label="Robotika TUS logo">
      <rect width="32" height="32" rx="3" className="fill-graphite-900" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="2.5" fill="none" stroke="rgb(255 255 255 / 0.18)" />
      <path d="M8 24h9" stroke="#fff" strokeWidth="2.4" strokeLinecap="square" />
      <path
        d="M11 24 16 14l7-4"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
        fill="none"
      />
      <circle cx="16" cy="14" r="2.6" className="fill-signal-600" />
      <circle cx="23" cy="10" r="1.6" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display text-[15px] font-extrabold tracking-tight",
            inverted ? "text-white" : "text-ink",
          )}
        >
          ROBOTIKA TUS
        </span>
        <span className={cn("label-mono mt-1 block !text-[10px]", inverted ? "text-neutral-300" : "text-muted")}>
          Telkom Univ. Surabaya
        </span>
      </span>
    </span>
  );
}
