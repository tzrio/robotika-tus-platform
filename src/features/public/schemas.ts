import { z } from "zod";

export const contactFormSchema = z.object({
  fullName: z.string().trim().min(3, "Name must be at least 3 characters").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  organization: z.string().trim().max(100).optional(),
  topic: z.enum(["general", "collaboration", "sponsorship", "recruitment", "other"]),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;

export const publicRegistrationSchema = z.object({
  fullName: z.string().trim().min(3, "Full name must be at least 3 characters").max(100),
  nim: z.string().trim().min(6, "NIM must be at least 6 characters").max(20),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().min(8, "Enter a valid phone number").max(24),
  studyProgram: z.string().trim().min(2, "Study program is required").max(80),
  intakeYear: z.coerce.number().int().min(2020, "Invalid intake year").max(2030, "Invalid intake year"),
  preferredDivisionId: z.string().min(1, "Select your preferred division"),
  secondChoiceDivisionName: z.string().optional(),
});

export type PublicRegistrationValues = z.infer<typeof publicRegistrationSchema>;
