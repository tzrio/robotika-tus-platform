"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowLeftRight, Boxes, CheckCircle2, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inventoryCategories } from "@/data/mock/admin-seed";
import { inventoryItemsStore, inventoryLoansStore } from "@/data/mock/admin-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, makeId } from "@/lib/utils";
import type { InventoryCondition, InventoryItem, InventoryLoan } from "@/types";
import { borrowSchema, inventoryItemSchema, type BorrowFormValues, type InventoryItemFormValues } from "../schemas";
import { borrowInventoryItem, returnInventoryLoan } from "../service";

export function InventoryView() {
  const { role, period } = useMockSession();
  const [items, setItems] = inventoryItemsStore.useStore();
  const [loans, setLoans] = inventoryLoansStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [catFilter, setCatFilter] = React.useState("all");
  const [condFilter, setCondFilter] = React.useState<"all" | InventoryCondition>("all");
  const [itemDialogOpen, setItemDialogOpen] = React.useState(false);
  const [borrowDialogOpen, setBorrowDialogOpen] = React.useState(false);

  const itemForm = useForm<InventoryItemFormValues>({
    resolver: zodResolver(inventoryItemSchema) as never,
    defaultValues: { code: "", name: "", category: inventoryCategories[0], quantityTotal: 1, condition: "available", location: "", notes: "" },
  });

  const borrowForm = useForm<BorrowFormValues>({
    resolver: zodResolver(borrowSchema) as never,
    defaultValues: { itemId: items[0]?.id ?? "", quantity: 1, borrowerName: "", borrowerDivision: divisions[0]?.name ?? "Software", purpose: "", dueAt: "2027-01-25" },
  });

  if (!can(role, "inventory.read")) {
    return (
      <>
        <PageHeader title="Inventory" />
        <PermissionRestricted />
      </>
    );
  }

  const filteredItems = items.filter((i) => {
    if (catFilter !== "all" && i.category !== catFilter) return false;
    if (condFilter !== "all" && i.condition !== condFilter) return false;
    return true;
  });

  function onAddItem(values: InventoryItemFormValues) {
    const created: InventoryItem = {
      id: makeId("inv"),
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      category: values.category,
      quantityTotal: values.quantityTotal,
      quantityAvailable: values.condition === "available" ? values.quantityTotal : 0,
      condition: values.condition,
      location: values.location.trim(),
      notes: values.notes?.trim() || undefined,
    };
    setItems((prev) => [created, ...prev]);
    toast.success("Inventory item added", { description: created.name });
    itemForm.reset();
    setItemDialogOpen(false);
  }

  function onBorrow(values: BorrowFormValues) {
    const res = borrowInventoryItem(items, loans, values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setItems(res.items);
    setLoans(res.loans);
    toast.success("Item borrowed", { description: `${values.quantity} unit(s) loaned to ${values.borrowerName}` });
    borrowForm.reset();
    setBorrowDialogOpen(false);
  }

  function onReturn(loan: InventoryLoan) {
    const res = returnInventoryLoan(items, loans, loan.id);
    setItems(res.items);
    setLoans(res.loans);
    toast.success("Item returned", { description: `${loan.itemName} stock restored` });
  }

  const itemColumns: Column<InventoryItem>[] = [
    {
      key: "name",
      header: "Item",
      accessor: (i) => i.name,
      sortable: true,
      cell: (i) => (
        <div>
          <p className="font-bold text-ink">{i.name}</p>
          <p className="font-mono text-[11px] text-muted">
            {i.code} · {i.location}
          </p>
        </div>
      ),
    },
    { key: "category", header: "Category", accessor: (i) => i.category, sortable: true, cell: (i) => <Badge tone="neutral">{i.category}</Badge> },
    {
      key: "stock",
      header: "Stock",
      accessor: (i) => i.quantityAvailable,
      sortable: true,
      numeric: true,
      cell: (i) => (
        <span className="tabular font-semibold">
          {i.quantityAvailable} / {i.quantityTotal}
        </span>
      ),
    },
    { key: "condition", header: "Condition", accessor: (i) => i.condition, sortable: true, cell: (i) => <StatusBadge status={i.condition} /> },
  ];

  const loanColumns: Column<InventoryLoan>[] = [
    {
      key: "itemName",
      header: "Item",
      accessor: (l) => l.itemName,
      sortable: true,
      cell: (l) => (
        <div>
          <p className="font-bold">{l.itemName}</p>
          <p className="font-mono text-[11px] text-muted">
            {l.itemCode} · Qty {l.quantity}
          </p>
        </div>
      ),
    },
    {
      key: "borrower",
      header: "Borrower",
      accessor: (l) => l.borrowerName,
      sortable: true,
      cell: (l) => (
        <div>
          <p className="font-semibold">{l.borrowerName}</p>
          <p className="text-xs text-muted">{l.borrowerDivision}</p>
        </div>
      ),
    },
    { key: "dueAt", header: "Due", accessor: (l) => l.dueAt, sortable: true, cell: (l) => <span className="tabular">{formatDate(l.dueAt)}</span> },
    { key: "status", header: "Status", accessor: (l) => l.status, sortable: true, cell: (l) => <StatusBadge status={l.status} /> },
  ];

  const activeLoans = loans.filter((l) => l.status === "borrowed").length;
  const issueItems = items.filter((i) => i.condition === "damaged" || i.condition === "under_maintenance").length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Administration · Period ${period.name}`}
        title="Inventory management"
        description="Lab equipment, electronics stock, borrowing records and condition tracking."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setBorrowDialogOpen(true)}>
              <ArrowLeftRight /> Borrow item
            </Button>
            <Button size="sm" onClick={() => setItemDialogOpen(true)}>
              <Plus /> Add item
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Inventory SKUs" value={items.length} caption="tracked items" icon={Boxes} />
        <StatCard label="Available units" value={items.reduce((s, i) => s + i.quantityAvailable, 0)} caption={`of ${items.reduce((s, i) => s + i.quantityTotal, 0)} total`} icon={CheckCircle2} />
        <StatCard label="Active loans" value={activeLoans} caption="currently borrowed" icon={ArrowLeftRight} />
        <StatCard label="Damaged / maint." value={issueItems} caption="needs attention" icon={AlertTriangle} />
      </div>

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Items ({items.length})</TabsTrigger>
          <TabsTrigger value="loans">Borrowing & returns ({loans.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="items">
          <DataTable
            caption="Inventory items"
            data={filteredItems}
            columns={itemColumns}
            getRowId={(i) => i.id}
            searchPlaceholder="Search name, code, location…"
            emptyTitle="No inventory items found"
            filters={
              <div className="flex flex-wrap gap-2">
                <div className="w-48">
                  <Select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                    <option value="all">All categories</option>
                    {inventoryCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-40">
                  <Select aria-label="Filter by condition" value={condFilter} onChange={(e) => setCondFilter(e.target.value as "all" | InventoryCondition)}>
                    <option value="all">All conditions</option>
                    <option value="available">Available</option>
                    <option value="borrowed">Borrowed</option>
                    <option value="under_maintenance">Maintenance</option>
                    <option value="damaged">Damaged</option>
                  </Select>
                </div>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="loans">
          <DataTable
            caption="Borrowing records"
            data={loans}
            columns={loanColumns}
            getRowId={(l) => l.id}
            searchPlaceholder="Search item, borrower, division…"
            emptyTitle="No borrowing records"
            rowActions={(l) =>
              l.status === "borrowed" ? (
                <Button size="sm" variant="outline" onClick={() => onReturn(l)}>
                  <RotateCcw /> Return
                </Button>
              ) : (
                <span className="text-xs text-muted">Returned</span>
              )
            }
          />
        </TabsContent>
      </Tabs>

      {/* Add Item Dialog */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent title="Add inventory item" size="md">
          <form onSubmit={itemForm.handleSubmit(onAddItem)} noValidate>
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Item code" htmlFor="inv-code" required error={itemForm.formState.errors.code?.message}>
                  <Input id="inv-code" placeholder="e.g. INV-SNS-010" {...itemForm.register("code")} />
                </Field>
                <Field label="Category" htmlFor="inv-cat" required>
                  <Select id="inv-cat" {...itemForm.register("category")}>
                    {inventoryCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Item name" htmlFor="inv-name" required error={itemForm.formState.errors.name?.message}>
                <Input id="inv-name" {...itemForm.register("name")} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Total qty" htmlFor="inv-qty" required error={itemForm.formState.errors.quantityTotal?.message}>
                  <Input id="inv-qty" type="number" {...itemForm.register("quantityTotal")} />
                </Field>
                <Field label="Condition" htmlFor="inv-cond">
                  <Select id="inv-cond" {...itemForm.register("condition")}>
                    <option value="available">Available</option>
                    <option value="borrowed">Borrowed</option>
                    <option value="under_maintenance">Maintenance</option>
                    <option value="damaged">Damaged</option>
                  </Select>
                </Field>
                <Field label="Location" htmlFor="inv-loc" required error={itemForm.formState.errors.location?.message}>
                  <Input id="inv-loc" placeholder="Cabinet A-1" {...itemForm.register("location")} />
                </Field>
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit">Add item</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Borrow Item Dialog */}
      <Dialog open={borrowDialogOpen} onOpenChange={setBorrowDialogOpen}>
        <DialogContent title="Record item borrowing" description="Decrements available stock immediately." size="md">
          <form onSubmit={borrowForm.handleSubmit(onBorrow)} noValidate>
            <DialogBody className="space-y-4">
              <Field label="Item" htmlFor="br-item" required error={borrowForm.formState.errors.itemId?.message}>
                <Select id="br-item" {...borrowForm.register("itemId")}>
                  {items
                    .filter((i) => i.quantityAvailable > 0)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantityAvailable} avail.)
                      </option>
                    ))}
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Quantity" htmlFor="br-qty" required error={borrowForm.formState.errors.quantity?.message}>
                  <Input id="br-qty" type="number" {...borrowForm.register("quantity")} />
                </Field>
                <Field label="Return due date" htmlFor="br-due" required error={borrowForm.formState.errors.dueAt?.message}>
                  <Input id="br-due" type="date" {...borrowForm.register("dueAt")} />
                </Field>
                <Field label="Borrower name" htmlFor="br-name" required error={borrowForm.formState.errors.borrowerName?.message}>
                  <Input id="br-name" {...borrowForm.register("borrowerName")} />
                </Field>
                <Field label="Division" htmlFor="br-div" required>
                  <Select id="br-div" {...borrowForm.register("borrowerDivision")}>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Purpose" htmlFor="br-purp" required error={borrowForm.formState.errors.purpose?.message}>
                <Input id="br-purp" placeholder="e.g. Competition robot testing" {...borrowForm.register("purpose")} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit">Record borrowing</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
