import { z } from "zod";

export const projectSchema = z.object({
  name: z.string().trim().min(3, "Project name must be at least 3 characters").max(120),
  description: z.string().trim().min(5, "Description is required").max(1000),
  category: z.string().min(1, "Select a category"),
  divisionId: z.string(),
  leaderMemberId: z.string().min(1, "Select a project leader"),
  startDate: z.string().min(1, "Start date is required"),
  targetDate: z.string().min(1, "Target date is required"),
  status: z.enum(["planning", "active", "on_hold", "completed", "cancelled"]),
  priority: z.enum(["low", "medium", "high"]),
  budget: z.coerce.number().min(0).optional(),
  repoUrl: z.string().trim().max(240).optional(),
});

export type ProjectFormValues = z.infer<typeof projectSchema>;

export const milestoneSchema = z.object({
  title: z.string().trim().min(3, "Milestone title is required").max(120),
  dueOn: z.string().min(1, "Deadline is required"),
  pic: z.string().trim().min(2, "PIC is required").max(80),
  status: z.enum(["not_started", "in_progress", "completed"]),
  progress: z.coerce.number().int().min(0).max(100),
});

export type MilestoneFormValues = z.infer<typeof milestoneSchema>;
