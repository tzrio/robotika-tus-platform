import { z } from "zod";

export const letterSchema = z.object({
  direction: z.enum(["outgoing", "incoming"]),
  categoryCode: z.enum(["SK", "SU", "SPm", "SPb", "SPp", "SPn"]),
  subject: z.string().trim().min(4, "Subject must be at least 4 characters").max(160),
  recipient: z.string().trim().min(2, "Recipient is required").max(120),
  sender: z.string().trim().min(2, "Sender is required").max(120),
  body: z.string().trim().min(10, "Letter body must be at least 10 characters").max(4000),
});

export type LetterFormValues = z.infer<typeof letterSchema>;
