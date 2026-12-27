"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Settings, UserRound, VenetianMask } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { mockRoleSwitcherEnabled, useMockSession } from "@/lib/auth/mock-session";
import type { PortalSessionUser } from "@/components/navigation/portal-shell";
import { roleLabels, roleOrder, can } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/types";
import { initials } from "@/lib/utils";

export function UserMenu({ sessionUser }: { sessionUser?: PortalSessionUser }) {
  const router = useRouter();
  const { role, persona, setRole } = useMockSession();

  const displayName = sessionUser?.fullName ?? persona.name;
  const displayEmail = sessionUser?.email ?? persona.email;
  const displayRole = sessionUser?.roleLabel ?? persona.position;
  const canViewSettings = sessionUser ? sessionUser.canReadSettings : can(role, "settings.read");

  function switchRole(next: string) {
    setRole(next as RoleKey);
    toast.info(`Simulating role: ${roleLabels[next as RoleKey]}`, {
      description: "UI preview only. This is not real authorization.",
    });
    router.push("/portal");
  }

  async function handleSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-1.5 sm:px-2" aria-label="Open user menu">
          <span className="flex size-7 items-center justify-center rounded-sm bg-graphite-900 text-[11px] font-bold text-white">
            {initials(displayName)}
          </span>
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-xs font-bold">{displayName}</span>
            <span className="block text-[11px] font-medium text-muted">{displayRole}</span>
          </span>
          <ChevronDown className="!size-3.5 text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <div className="px-2.5 py-2">
          <p className="text-[13px] font-bold">{displayName}</p>
          <p className="text-xs text-muted">{displayEmail}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/portal/profile">
            <UserRound /> My profile
          </Link>
        </DropdownMenuItem>
        {canViewSettings && (
          <DropdownMenuItem asChild>
            <Link href="/portal/settings">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
        )}

        {mockRoleSwitcherEnabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center gap-1.5">
              <VenetianMask className="size-3.5" /> Simulate role (mock)
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup value={role} onValueChange={switchRole}>
              {roleOrder.map((r) => (
                <DropdownMenuRadioItem key={r} value={r}>
                  {roleLabels[r]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => void handleSignOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
