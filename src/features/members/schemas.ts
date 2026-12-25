import { z } from "zod";

export const memberSchema = z.object({
  fullName: z.string().trim().min(3, "Full name must be at least 3 characters").max(100),
  nim: z.string().trim().min(6, "NIM must be at least 6 characters").max(20),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().min(8, "Enter a valid phone number").max(24),
  studyProgram: z.string().trim().min(2, "Study program is required").max(80),
  intakeYear: z.coerce.number().int().min(2018, "Invalid intake year").max(2035, "Invalid intake year"),
  divisionId: z.string().min(1, "Select a division"),
  /** Organizational position (separate from system account role). */
  position: z.string().trim().min(2, "Organizational position is required").max(80),
  accountRole: z.enum([
    "super_admin",
    "ketua",
    "wakil_ketua",
    "sekretaris",
    "bendahara",
    "koordinator_divisi",
    "pengurus",
    "anggota",
    "applicant",
  ]),
  status: z.enum(["active", "alumni", "inactive", "resigned"]),
});

export type MemberFormValues = z.infer<typeof memberSchema>;
