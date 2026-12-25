import { z } from "zod";

export const documentSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(140),
  category: z.string().min(1, "Select a category"),
  description: z.string().trim().min(4, "Description is required").max(600),
  owner: z.string().trim().min(2, "Owner is required").max(80),
  division: z.string(),
  visibility: z.enum(["public", "members", "division", "restricted"]),
  status: z.enum(["draft", "active", "archived"]),
  fileName: z.string().trim().min(3, "File name is required").max(160),
  fileType: z.string().trim().min(2).max(16),
  fileSizeKb: z.coerce.number().int().min(1).max(100_000),
});

export type DocumentFormValues = z.infer<typeof documentSchema>;
