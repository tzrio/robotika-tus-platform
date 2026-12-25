import { describe, expect, it } from "vitest";
import { borrowInventoryItem, returnInventoryLoan } from "./service";
import { seedInventoryItems, seedInventoryLoans } from "@/data/mock/admin-seed";

describe("inventory service", () => {
  it("decrements stock on borrow, rejects over-borrowing, and restores on return", () => {
    const tooMany = borrowInventoryItem(seedInventoryItems, seedInventoryLoans, {
      itemId: "inv-1",
      quantity: 5,
      borrowerName: "Test",
      borrowerDivision: "Software",
      purpose: "Testing",
      dueAt: "2027-01-20",
    });
    expect(tooMany.ok).toBe(false);

    const borrowed = borrowInventoryItem(seedInventoryItems, seedInventoryLoans, {
      itemId: "inv-2",
      quantity: 2,
      borrowerName: "Bagas",
      borrowerDivision: "Software",
      purpose: "Firmware",
      dueAt: "2027-01-20",
    });
    expect(borrowed.ok).toBe(true);
    if (!borrowed.ok) return;
    expect(borrowed.items.find((i) => i.id === "inv-2")?.quantityAvailable).toBe(4);

    const loanId = borrowed.loans[0].id;
    const returned = returnInventoryLoan(borrowed.items, borrowed.loans, loanId);
    expect(returned.items.find((i) => i.id === "inv-2")?.quantityAvailable).toBe(6);
    expect(returned.loans[0].status).toBe("returned");
  });
});
