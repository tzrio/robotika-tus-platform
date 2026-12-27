"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Lightweight top-edge navigation progress indicator for Portal route transitions.
 * - Delays showing by 120ms so fast navigations never flicker.
 * - Respects `prefers-reduced-motion` via Tailwind `motion-reduce:transition-none`.
 */
export function RouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const id = requestAnimationFrame(() => setVisible(false));
    return () => cancelAnimationFrame(id);
  }, [pathname, searchParams]);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest("a");
      if (!target || target.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const href = target.getAttribute("href");
      if (!href || !href.startsWith("/portal") || href === pathname) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setVisible(true), 120);
    }
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Navigating"
      className="fixed inset-x-0 top-0 z-50 h-0.5 bg-signal-600/20"
    >
      <div className="h-full w-2/3 animate-pulse bg-signal-600 transition-all duration-300 motion-reduce:animate-none motion-reduce:transition-none" />
    </div>
  );
}
