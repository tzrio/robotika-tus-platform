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
import { roleLabels, roleOrder, can } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/types";
import { initials } from "@/lib/utils";

export function UserMenu() {
  const router = useRouter();
  const { role, persona, setRole } = useMockSession();

  function switchRole(next: string) {
    setRole(next as RoleKey);
    toast.info(`Simulating role: ${roleLabels[next as RoleKey]}`, {
      description: "UI preview only. This is not real authorization.",
    });
    router.push("/portal");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-1.5 sm:px-2" aria-label="Open user menu">
          <span className="flex size-7 items-center justify-center rounded-sm bg-graphite-900 text-[11px] font-bold text-white">
            {initials(persona.name)}
          </span>
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-xs font-bold">{persona.name}</span>
            <span className="block text-[11px] font-medium text-muted">{persona.position}</span>
          </span>
          <ChevronDown className="!size-3.5 text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <div className="px-2.5 py-2">
          <p className="text-[13px] font-bold">{persona.name}</p>
          <p className="text-xs text-muted">{persona.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/portal/profile">
            <UserRound /> My profile
          </Link>
        </DropdownMenuItem>
        {can(role, "settings.read") && (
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
        <DropdownMenuItem asChild destructive>
          <Link href="/login">
            <LogOut /> Sign out
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
