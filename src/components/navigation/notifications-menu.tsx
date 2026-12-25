"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { mockNotifications } from "@/data/mock/notifications";
import { cn, formatDateTime } from "@/lib/utils";

export function NotificationsMenu() {
  const [items, setItems] = React.useState(mockNotifications);
  const unread = items.filter((n) => !n.read).length;

  function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    toast.success("All notifications marked as read");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${unread} unread`}>
          <Bell />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-signal-600 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between px-3 py-2">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          <Button variant="ghost" size="sm" disabled={unread === 0} onClick={markAllRead}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <DropdownMenuSeparator className="m-0" />
        <ul className="max-h-80 divide-y divide-line overflow-y-auto">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.href}
                onClick={() => setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
                className={cn("block px-3 py-2.5 hover:bg-neutral-100", !n.read && "bg-signal-100/40")}
              >
                <div className="flex items-start gap-2">
                  <span
                    aria-hidden
                    className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-signal-600")}
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold">{n.title}</p>
                    <p className="text-xs text-muted">{n.body}</p>
                    <p className="label-mono mt-1 !text-[10px] text-charcoal-400">{formatDateTime(n.at)}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
