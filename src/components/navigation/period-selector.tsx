"use client";

import { CalendarRange, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMockSession } from "@/lib/auth/mock-session";

export function PeriodSelector() {
  const { period, periods, setPeriodId } = useMockSession();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Management period: ${period.name}`}>
          <CalendarRange />
          <span className="tabular">{period.name}</span>
          <ChevronDown className="!size-3.5 text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Management period</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={period.id} onValueChange={setPeriodId}>
          {periods.map((p) => (
            <DropdownMenuRadioItem key={p.id} value={p.id}>
              <span className="tabular font-semibold">{p.name}</span>
              <Badge tone={p.status === "active" ? "ok" : "neutral"}>
                {p.status === "active" ? "Current" : "Archived"}
              </Badge>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
