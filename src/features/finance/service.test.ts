import { describe, expect, it } from "vitest";
import { computeFinancialSummary } from "./service";
import { seedTransactions } from "@/data/mock/admin-seed";

describe("finance service", () => {
  it("computes balance as approved income minus approved expenses", () => {
    const summary = computeFinancialSummary(seedTransactions);
    expect(summary.totalIncome).toBe(19_300_000);
    expect(summary.totalExpense).toBe(830_000);
    expect(summary.balance).toBe(18_470_000);
  });
});
