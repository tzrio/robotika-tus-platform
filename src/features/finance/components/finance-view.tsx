"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowUpRight, Plus, Receipt, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Alert, Progress } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { financeCategories } from "@/data/mock/admin-seed";
import { budgetsStore, transactionsStore } from "@/data/mock/admin-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { cn, formatDate, formatRupiah, makeId } from "@/lib/utils";
import type { FinancialTransaction, TransactionKind } from "@/types";
import { transactionSchema, type TransactionFormValues } from "../schemas";
import { computeBudgetUsage, computeFinancialSummary } from "../service";

export function FinanceView() {
  const { role, persona, period } = useMockSession();
  const [transactions, setTransactions] = transactionsStore.useStore();
  const [budgets] = budgetsStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [kindFilter, setKindFilter] = React.useState<"all" | TransactionKind>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [selectedTx, setSelectedTx] = React.useState<FinancialTransaction | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema) as never,
    defaultValues: {
      kind: "expense",
      category: financeCategories.expense[0],
      amount: 0,
      date: "2027-01-10",
      description: "",
      division: "",
      receiptName: "",
    },
  });

  const watchedKind = useWatch({ control, name: "kind" });

  if (!can(role, "finance.read")) {
    return (
      <>
        <PageHeader title="Finance" />
        <PermissionRestricted />
      </>
    );
  }

  const summary = computeFinancialSummary(transactions);
  const budgetRows = computeBudgetUsage(budgets, transactions);
  const totalAllocated = budgets.reduce((s, b) => s + b.allocated, 0);
  const filtered = transactions.filter((t) => (kindFilter === "all" ? true : t.kind === kindFilter));

  function onSubmit(values: TransactionFormValues) {
    const created: FinancialTransaction = {
      id: makeId("tx"),
      periodId: period.id,
      kind: values.kind,
      category: values.category,
      amount: values.amount,
      date: values.date,
      description: values.description.trim(),
      division: values.division || null,
      receiptName: values.receiptName?.trim() || undefined,
      recordedBy: persona.name,
      status: "approved",
    };
    setTransactions((prev) => [created, ...prev]);
    toast.success(`${values.kind === "income" ? "Income" : "Expense"} recorded`, {
      description: `${formatRupiah(values.amount)} — balance updated`,
    });
    reset();
    setFormOpen(false);
  }

  const columns: Column<FinancialTransaction>[] = [
    {
      key: "description",
      header: "Transaction",
      accessor: (t) => t.description,
      sortable: true,
      cell: (t) => (
        <div>
          <p className="font-bold text-ink">{t.description}</p>
          <p className="text-xs text-muted">
            {t.category} {t.division ? `· ${t.division}` : ""}
          </p>
        </div>
      ),
    },
    { key: "date", header: "Date", accessor: (t) => t.date, sortable: true, cell: (t) => <span className="tabular">{formatDate(t.date)}</span> },
    { key: "kind", header: "Type", accessor: (t) => t.kind, sortable: true, cell: (t) => <StatusBadge status={t.kind} /> },
    {
      key: "amount",
      header: "Amount",
      accessor: (t) => t.amount,
      sortable: true,
      numeric: true,
      cell: (t) => (
        <span className={cn("tabular font-bold", t.kind === "expense" ? "text-signal-700" : "text-ok-700")}>
          {t.kind === "expense" ? "−" : "+"}
          {formatRupiah(t.amount)}
        </span>
      ),
    },
    {
      key: "receipt",
      header: "Receipt",
      accessor: (t) => t.receiptName ?? "",
      cell: (t) => (t.receiptName ? <Badge tone="outline">{t.receiptName}</Badge> : <span className="text-xs text-muted">—</span>),
    },
  ];

  // Category summary for report tab
  const byCategory = Array.from(
    transactions.reduce((map, t) => {
      const key = `${t.kind}:${t.category}`;
      const cur = map.get(key) ?? { kind: t.kind, category: t.category, total: 0, count: 0 };
      cur.total += t.amount;
      cur.count += 1;
      map.set(key, cur);
      return map;
    }, new Map<string, { kind: TransactionKind; category: string; total: number; count: number }>()),
  ).map(([, v]) => v);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Administration · Period ${period.name}`}
        title="Financial management"
        description="Cash balance, income and expense ledger, division budgets and financial reports (IDR)."
        actions={
          <Button size="sm" onClick={() => setFormOpen(true)}>
            <Plus /> Record transaction
          </Button>
        }
      />

      <Alert tone="warn" title="Sample financial data (UI development only)">
        Figures below are mock transactions for testing balance calculations and reporting — NOT real Robotika TUS treasury records.
      </Alert>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Current balance" value={formatRupiah(summary.balance)} caption="income − expenses" icon={Wallet} className="col-span-2 lg:col-span-1" />
        <StatCard label="Total income" value={formatRupiah(summary.totalIncome)} caption="approved entries" icon={ArrowDownLeft} />
        <StatCard label="Total expenses" value={formatRupiah(summary.totalExpense)} caption="approved entries" icon={ArrowUpRight} />
        <StatCard label="Total budget" value={formatRupiah(totalAllocated)} caption={`${budgets.length} divisions`} icon={Receipt} />
      </div>

      <Tabs defaultValue="ledger">
        <TabsList>
          <TabsTrigger value="ledger">Transactions ({transactions.length})</TabsTrigger>
          <TabsTrigger value="budgets">Budget allocation</TabsTrigger>
          <TabsTrigger value="reports">Financial report</TabsTrigger>
        </TabsList>

        <TabsContent value="ledger">
          <DataTable
            caption="Financial transactions"
            data={filtered}
            columns={columns}
            getRowId={(t) => t.id}
            searchPlaceholder="Search description, category, division…"
            onRowClick={(t) => setSelectedTx(t)}
            emptyTitle="No transactions found"
            filters={
              <div className="w-40">
                <Select aria-label="Filter by type" value={kindFilter} onChange={(e) => setKindFilter(e.target.value as "all" | TransactionKind)}>
                  <option value="all">All types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </Select>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="budgets">
          <div className="grid gap-4 md:grid-cols-2">
            {budgetRows.map((b) => (
              <div key={b.id} className="rounded-lg border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold">{b.name}</h3>
                  <StatusBadge status={b.status} />
                </div>
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Spent: {formatRupiah(b.spent)}</span>
                    <span className="tabular font-semibold">{b.percent}%</span>
                  </div>
                  <Progress value={b.percent} label={`${b.name} budget`} />
                  <p className="tabular text-xs text-muted">
                    Allocated: {formatRupiah(b.allocated)} · Remaining: {formatRupiah(b.remaining)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="reports">
          <Panel title="Summary by category" description="Aggregated from approved mock transactions" flush>
            <ul className="divide-y divide-line">
              {byCategory.map((row) => (
                <li key={`${row.kind}-${row.category}`} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={row.kind} />
                    <span className="font-bold">{row.category}</span>
                    <span className="text-xs text-muted">({row.count} entries)</span>
                  </div>
                  <span className={cn("tabular font-bold", row.kind === "expense" ? "text-signal-700" : "text-ok-700")}>
                    {row.kind === "expense" ? "−" : "+"}
                    {formatRupiah(row.total)}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* Record Transaction Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent title="Record transaction" description="Adds an approved mock transaction and updates the balance immediately." size="md">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type" htmlFor="tx-kind" required>
                  <Select id="tx-kind" {...register("kind")}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </Select>
                </Field>
                <Field label="Category" htmlFor="tx-cat" required error={errors.category?.message}>
                  <Select id="tx-cat" {...register("category")}>
                    {(watchedKind === "income" ? financeCategories.income : financeCategories.expense).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Amount (IDR)" htmlFor="tx-amt" required error={errors.amount?.message}>
                  <Input id="tx-amt" type="number" invalid={!!errors.amount} placeholder="e.g. 250000" {...register("amount")} />
                </Field>
                <Field label="Date" htmlFor="tx-date" required error={errors.date?.message}>
                  <Input id="tx-date" type="date" invalid={!!errors.date} {...register("date")} />
                </Field>
              </div>
              <Field label="Description" htmlFor="tx-desc" required error={errors.description?.message}>
                <Input id="tx-desc" invalid={!!errors.description} placeholder="What was this transaction for?" {...register("description")} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Division (optional)" htmlFor="tx-div">
                  <Select id="tx-div" {...register("division")}>
                    <option value="">Organization-wide</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Receipt filename (mock)" htmlFor="tx-rcpt">
                  <Input id="tx-rcpt" placeholder="e.g. nota-0110.jpg" {...register("receiptName")} />
                </Field>
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                Save transaction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transaction Detail Dialog */}
      <Dialog open={Boolean(selectedTx)} onOpenChange={(open) => !open && setSelectedTx(null)}>
        <DialogContent title="Transaction details" size="sm">
          {selectedTx && (
            <DialogBody className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedTx.kind} />
                <span className={cn("tabular font-display text-lg font-extrabold", selectedTx.kind === "expense" ? "text-signal-700" : "text-ok-700")}>
                  {selectedTx.kind === "expense" ? "−" : "+"}
                  {formatRupiah(selectedTx.amount)}
                </span>
              </div>
              <p className="font-bold">{selectedTx.description}</p>
              <dl className="space-y-2 border-t border-line pt-3">
                <div className="flex justify-between">
                  <dt className="text-muted">Category</dt>
                  <dd className="font-semibold">{selectedTx.category}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Date</dt>
                  <dd className="tabular font-semibold">{formatDate(selectedTx.date)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Division</dt>
                  <dd className="font-semibold">{selectedTx.division ?? "Organization-wide"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Recorded by</dt>
                  <dd className="font-semibold">{selectedTx.recordedBy}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Receipt</dt>
                  <dd className="font-mono text-xs">{selectedTx.receiptName ?? "None"}</dd>
                </div>
              </dl>
            </DialogBody>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
