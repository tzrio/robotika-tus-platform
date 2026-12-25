import { z } from "zod";

export const programSchema = z.object({
  name: z.string().trim().min(3, "Program name must be at least 3 characters").max(120),
  description: z.string().trim().min(5, "Description is required").max(600),
  division: z.string(),
  pic: z.string().trim().min(2, "Assign a PIC").max(80),
  status: z.enum(["planned", "active", "completed", "archived"]),
  startsOn: z.string().min(1, "Start date is required"),
  endsOn: z.string().min(1, "End date is required"),
});

export type ProgramFormValues = z.infer<typeof programSchema>;

export const taskSchema = z.object({
  title: z.string().trim().min(3, "Task title must be at least 3 characters").max(120),
  description: z.string().trim().max(1000).optional(),
  programId: z.string().min(1, "Select a program"),
  assignee: z.string().trim().min(2, "Assign a member").max(80),
  division: z.string().optional(),
  dueAt: z.string().min(1, "Deadline is required"),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["not_started", "in_progress", "submitted", "under_review", "revision_required", "completed"]),
});

export type TaskFormValues = z.infer<typeof taskSchema>;

export const submissionSchema = z.object({
  content: z.string().trim().min(5, "Describe what you completed").max(1000),
  link: z.string().trim().max(300).optional(),
});

export type SubmissionFormValues = z.infer<typeof submissionSchema>;
