"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Breadcrumbs } from "@/components/navigation/breadcrumbs";
import { GlobalSearch } from "@/components/navigation/global-search";
import { NotificationsMenu } from "@/components/navigation/notifications-menu";
import { PeriodSelector } from "@/components/navigation/period-selector";
import { RouteProgressBar } from "@/components/navigation/route-progress";
import { SidebarContent } from "@/components/navigation/sidebar";
import { UserMenu } from "@/components/navigation/user-menu";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MockSessionProvider, mockRoleSwitcherEnabled } from "@/lib/auth/mock-session";
import type { RoleKey } from "@/types";

export interface PortalSessionUser {
  fullName: string;
  email: string;
  roleLabel: string;
  primaryRoleKey: RoleKey;
  canReadSettings: boolean;
}

function MobileNav({ sessionUser }: { sessionUser?: PortalSessionUser }) {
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
          <SidebarContent sessionUser={sessionUser} onNavigate={() => setOpen(false)} />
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

function ShellInner({
  children,
  sessionUser,
  currentPeriodName,
}: {
  children: React.ReactNode;
  sessionUser?: PortalSessionUser;
  currentPeriodName?: string | null;
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <React.Suspense fallback={null}>
        <RouteProgressBar />
      </React.Suspense>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent sessionUser={sessionUser} />
      </aside>

      <div className="min-w-0 overflow-x-clip lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-5">
          <MobileNav sessionUser={sessionUser} />
          <div className="min-w-0 flex-1">
            <Breadcrumbs />
          </div>
          {mockRoleSwitcherEnabled && (
            <Badge
              tone="warn"
              className="hidden xl:inline-flex"
              title="Development mock role switcher is enabled."
            >
              Dev mock switcher
            </Badge>
          )}
          <GlobalSearch sessionUser={sessionUser} />
          <PeriodSelector currentPeriodName={currentPeriodName} />
          <NotificationsMenu />
          <UserMenu sessionUser={sessionUser} />
        </header>

        <div className="mx-auto max-w-360 space-y-5 p-3 sm:p-5">
          {!currentPeriodName && (
            <Alert tone="info" title="No active management period configured">
              Configure and activate an organization period in Settings to enable full period-scoped workflows.
            </Alert>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export function PortalShell({
  children,
  sessionUser,
  currentPeriodName,
}: {
  children: React.ReactNode;
  sessionUser?: PortalSessionUser;
  currentPeriodName?: string | null;
}) {
  const content = (
    <TooltipProvider>
      <ShellInner sessionUser={sessionUser} currentPeriodName={currentPeriodName}>
        {children}
      </ShellInner>
    </TooltipProvider>
  );

  // MockSessionProvider is strictly excluded from Production render paths.
  if (mockRoleSwitcherEnabled) {
    return <MockSessionProvider>{content}</MockSessionProvider>;
  }

  return content;
}
