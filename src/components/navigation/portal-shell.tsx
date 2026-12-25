"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Breadcrumbs } from "@/components/navigation/breadcrumbs";
import { GlobalSearch } from "@/components/navigation/global-search";
import { NotificationsMenu } from "@/components/navigation/notifications-menu";
import { PeriodSelector } from "@/components/navigation/period-selector";
import { SidebarContent } from "@/components/navigation/sidebar";
import { UserMenu } from "@/components/navigation/user-menu";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MockSessionProvider, useMockSession } from "@/lib/auth/mock-session";

function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(false));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
          <Menu />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-graphite-950/60 lg:hidden" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-pop lg:hidden">
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Portal navigation menu</DialogPrimitive.Description>
          <SidebarContent onNavigate={() => setOpen(false)} />
          <DialogPrimitive.Close
            aria-label="Close navigation"
            className="absolute right-2 top-3 rounded-md p-1.5 text-neutral-300 hover:bg-white/10"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const { period } = useMockSession();
  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      <div className="min-w-0 overflow-x-clip lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-5">
          <MobileNav />
          <div className="min-w-0 flex-1">
            <Breadcrumbs />
          </div>
          <Badge
            tone="warn"
            className="hidden xl:inline-flex"
            title="Simulated session. No real authentication is active."
          >
            Mock data · simulated role
          </Badge>
          <GlobalSearch />
          <PeriodSelector />
          <NotificationsMenu />
          <UserMenu />
        </header>

        <div className="mx-auto max-w-360 space-y-5 p-3 sm:p-5">
          {period.status !== "active" && (
            <Alert tone="warn" title={`Viewing archived period ${period.name}`}>
              Archived periods are read-only. In this mock build, figures below are still sample data for the current
              period.
            </Alert>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  return (
    <MockSessionProvider>
      <TooltipProvider>
        <ShellInner>{children}</ShellInner>
      </TooltipProvider>
    </MockSessionProvider>
  );
}
