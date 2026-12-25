import type { OrgEvent } from "@/types";
import type { NewEventValues } from "./schemas";

/** Convert a `datetime-local` value (WIB) into an ISO string with explicit offset. */
export function localInputToIso(value: string): string {
  // "2027-01-10T15:00" -> "2027-01-10T15:00:00+07:00"
  return value.length === 16 ? `${value}:00+07:00` : value;
}

let counter = 0;

/** Build a new event from validated form values. New events start as drafts until planned/approved. */
export function createEventFromForm(values: NewEventValues, periodId = "p-2027"): OrgEvent {
  counter += 1;
  return {
    id: `local-${Date.now()}-${counter}`,
    periodId,
    title: values.title.trim(),
    description: values.description?.trim() ?? "",
    startsAt: localInputToIso(values.startsAt),
    endsAt: values.endsAt ? localInputToIso(values.endsAt) : undefined,
    location: values.location.trim(),
    isOnline: values.isOnline ?? false,
    division: values.division || null,
    status: values.status ?? "draft",
    pic: values.pic.trim(),
    participants: [],
    documentation: [],
  };
}

export function sortEventsByDate(events: OrgEvent[]): OrgEvent[] {
  return [...events].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
}
