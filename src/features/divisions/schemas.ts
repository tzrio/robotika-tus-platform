import { z } from "zod";

export const divisionSchema = z.object({
  name: z.string().trim().min(2, "Division name must be at least 2 characters").max(60),
  code: z.string().trim().min(2, "Code is required (e.g. DIV-05)").max(16),
  tagline: z.string().trim().min(4, "Tagline is required").max(120),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(600),
  coordinator: z.string().trim().min(2, "Coordinator name is required").max(80),
  responsibilitiesText: z.string().trim().min(3, "Enter at least one responsibility"),
  expertiseText: z.string().trim().min(2, "Enter at least one area of expertise"),
});

export type DivisionFormValues = z.infer<typeof divisionSchema>;
