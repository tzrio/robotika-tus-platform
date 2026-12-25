import { z } from "zod";

export const positionSchema = z.object({
  title: z.string().trim().min(2, "Position title is required").max(80),
  code: z.string().trim().min(2, "Code is required").max(16),
  parentPositionId: z.string(),
  divisionId: z.string(),
  memberId: z.string(),
  sortOrder: z.coerce.number().int().min(1).max(99),
});

export type PositionFormValues = z.infer<typeof positionSchema>;
