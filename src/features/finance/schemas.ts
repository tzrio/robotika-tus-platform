import { z } from "zod";

export const transactionSchema = z.object({
  kind: z.enum(["income", "expense"]),
  category: z.string().min(1, "Select a category"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  date: z.string().min(1, "Date is required"),
  description: z.string().trim().min(3, "Description must be at least 3 characters").max(200),
  division: z.string(),
  receiptName: z.string().trim().max(120).optional(),
});

export type TransactionFormValues = z.infer<typeof transactionSchema>;
