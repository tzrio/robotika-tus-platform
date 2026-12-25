import { z } from "zod";

export const articleSchema = z.object({
  title: z.string().trim().min(4, "Title must be at least 4 characters").max(160),
  summary: z.string().trim().min(10, "Summary must be at least 10 characters").max(400),
  content: z.string().trim().min(10, "Content must be at least 10 characters").max(15000),
  category: z.string().min(1, "Select a category"),
  divisionId: z.string(),
  projectId: z.string(),
  tagsText: z.string().trim(),
  status: z.enum(["draft", "in_review", "published", "archived"]),
  revisionNote: z.string().trim().max(200).optional(),
});

export type ArticleFormValues = z.infer<typeof articleSchema>;
