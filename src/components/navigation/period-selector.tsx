"use client";

import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function PeriodSelector({ currentPeriodName }: { currentPeriodName?: string | null }) {
  return (
    <Button asChild variant="outline" size="sm" aria-label={`Management period: ${currentPeriodName ?? "Not set"}`}>
      <Link href="/portal/settings">
        <CalendarRange />
        <span className="tabular">{currentPeriodName ?? "No active period"}</span>
        <Badge tone={currentPeriodName ? "ok" : "warn"}>
          {currentPeriodName ? "Active" : "Setup"}
        </Badge>
      </Link>
    </Button>
  );
}
