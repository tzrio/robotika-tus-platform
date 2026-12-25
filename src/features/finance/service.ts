import type { BudgetAllocation, FinancialTransaction } from "@/types";

export interface BalanceSummary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
}

/** Compute income, expenses and balance from approved transactions. */
export function computeFinancialSummary(transactions: FinancialTransaction[]): BalanceSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.status !== "approved") continue;
    if (tx.kind === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;
  }
  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
  };
}

export function computeBudgetUsage(budgets: BudgetAllocation[], transactions: FinancialTransaction[]) {
  return budgets.map((b) => {
    const spent = transactions
      .filter((t) => t.status === "approved" && t.kind === "expense" && t.division === b.division)
      .reduce((sum, t) => sum + t.amount, 0);
    const percent = b.allocated > 0 ? Math.min(100, Math.round((spent / b.allocated) * 100)) : 0;
    return { ...b, spent, remaining: b.allocated - spent, percent };
  });
}
