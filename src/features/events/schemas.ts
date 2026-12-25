import { z } from "zod";

/** Form schema for creating/editing an event. Reused for server-side validation in Phase 4. */
export const newEventSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120, "Title is too long (max 120)"),
  description: z.string().trim().max(1000, "Description is too long").optional(),
  startsAt: z.string().min(1, "Select a date and time"),
  endsAt: z.string().optional(),
  location: z.string().trim().min(2, "Location is required").max(120, "Location is too long (max 120)"),
  isOnline: z.boolean().optional(),
  /** Division name; empty string = organization-wide. */
  division: z.string(),
  pic: z.string().trim().min(2, "Assign a person in charge").max(80),
  status: z.enum(["draft", "planned", "ongoing", "completed", "cancelled"]).optional(),
});

export type NewEventValues = z.infer<typeof newEventSchema>;
