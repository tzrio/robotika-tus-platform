import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchFinanceDirectory } from "@/lib/supabase/repositories/administration-rms";

export const metadata: Metadata = { title: "Finance" };

function formatIdr(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

export default async function PortalFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; kind?: string; status?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const res = await fetchFinanceDirectory({
    q: sp.q,
    kind: sp.kind,
    status: sp.status,
    category: sp.category,
    page,
    pageSize: 20,
  });

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>finance.read</code>) to view financial transactions.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load financial transactions">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize, summary } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Administration</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Finance</h1>
        <p className="mt-1 text-sm text-muted">
          Live financial ledger ({total} transactions). Summary totals reflect approved RLS-accessible rows only; approved transactions are immutable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="label-mono text-muted">Approved Income</p>
          <p className="mt-1 font-display text-lg font-bold text-ink">{formatIdr(summary.approvedIncome)}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="label-mono text-muted">Approved Expense</p>
          <p className="mt-1 font-display text-lg font-bold text-ink">{formatIdr(summary.approvedExpense)}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="label-mono text-muted">Approved Net</p>
          <p className="mt-1 font-display text-lg font-bold text-ink">{formatIdr(summary.approvedNet)}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="label-mono text-muted">Pending Entries</p>
          <p className="mt-1 font-display text-lg font-bold text-ink">{summary.pendingCount}</p>
        </div>
      </div>

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-5">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search description or budget..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="kind" defaultValue={sp.kind ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All kinds</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          name="category"
          defaultValue={sp.category ?? ""}
          placeholder="Category..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No transactions found">
          No financial transactions match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Kind</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((tx) => (
                <tr key={tx.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted">{tx.transaction_date}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{tx.description}</p>
                    <p className="text-xs text-muted">
                      {tx.period_name ?? "-"} {tx.budget_name ? `· ${tx.budget_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">{tx.category}</td>
                  <td className="px-4 py-3">
                    <Badge tone={tx.kind === "income" ? "ok" : "warn"}>{tx.kind}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">{formatIdr(tx.amount)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={tx.status === "approved" ? "ok" : tx.status === "rejected" ? "signal" : "neutral"}>
                      {tx.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={`/portal/finance?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/finance?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
