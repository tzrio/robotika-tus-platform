import { z } from "zod";

export const inventoryItemSchema = z.object({
  code: z.string().trim().min(3, "Item code is required").max(32),
  name: z.string().trim().min(3, "Item name is required").max(120),
  category: z.string().min(1, "Select a category"),
  quantityTotal: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  condition: z.enum(["available", "borrowed", "damaged", "under_maintenance"]),
  location: z.string().trim().min(2, "Location is required").max(80),
  notes: z.string().trim().max(300).optional(),
});

export type InventoryItemFormValues = z.infer<typeof inventoryItemSchema>;

export const borrowSchema = z.object({
  itemId: z.string().min(1, "Select an item"),
  quantity: z.coerce.number().int().min(1, "Borrow at least 1 unit"),
  borrowerName: z.string().trim().min(2, "Borrower name is required").max(80),
  borrowerDivision: z.string().min(1, "Select division"),
  purpose: z.string().trim().min(3, "Purpose is required").max(200),
  dueAt: z.string().min(1, "Return due date is required"),
});

export type BorrowFormValues = z.infer<typeof borrowSchema>;
