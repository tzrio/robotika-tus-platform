import type { InventoryItem, InventoryLoan } from "@/types";
import type { BorrowFormValues } from "./schemas";

export function borrowInventoryItem(
  items: InventoryItem[],
  loans: InventoryLoan[],
  values: BorrowFormValues,
): { ok: true; items: InventoryItem[]; loans: InventoryLoan[] } | { ok: false; error: string } {
  const item = items.find((i) => i.id === values.itemId);
  if (!item) return { ok: false, error: "Item not found" };
  if (values.quantity > item.quantityAvailable) {
    return { ok: false, error: `Only ${item.quantityAvailable} unit(s) available` };
  }

  const nextAvailable = item.quantityAvailable - values.quantity;
  const updatedItems = items.map((i) =>
    i.id === item.id
      ? {
          ...i,
          quantityAvailable: nextAvailable,
          condition: nextAvailable === 0 && i.condition === "available" ? ("borrowed" as const) : i.condition,
        }
      : i,
  );

  const loan: InventoryLoan = {
    id: `loan-${Date.now()}`,
    itemId: item.id,
    itemName: item.name,
    itemCode: item.code,
    quantity: values.quantity,
    borrowerName: values.borrowerName.trim(),
    borrowerDivision: values.borrowerDivision,
    purpose: values.purpose.trim(),
    borrowedAt: new Date().toISOString(),
    dueAt: values.dueAt.length === 10 ? `${values.dueAt}T17:00:00+07:00` : values.dueAt,
    status: "borrowed",
  };

  return { ok: true, items: updatedItems, loans: [loan, ...loans] };
}

export function returnInventoryLoan(
  items: InventoryItem[],
  loans: InventoryLoan[],
  loanId: string,
  conditionOnReturn = "Good condition",
): { items: InventoryItem[]; loans: InventoryLoan[] } {
  const loan = loans.find((l) => l.id === loanId);
  if (!loan || loan.status === "returned") return { items, loans };

  const updatedLoans = loans.map((l) =>
    l.id === loanId
      ? { ...l, status: "returned" as const, returnedAt: new Date().toISOString(), conditionOnReturn }
      : l,
  );

  const updatedItems = items.map((i) => {
    if (i.id !== loan.itemId) return i;
    const nextAvailable = Math.min(i.quantityTotal, i.quantityAvailable + loan.quantity);
    return {
      ...i,
      quantityAvailable: nextAvailable,
      condition: i.condition === "borrowed" && nextAvailable > 0 ? ("available" as const) : i.condition,
    };
  });

  return { items: updatedItems, loans: updatedLoans };
}
