"use client";

import { useActionState } from "react";
import {
  borrowInventoryAction,
  createInventoryItemAction,
  returnInventoryAction,
  type InventoryActionState,
} from "./actions";

const INITIAL_STATE: InventoryActionState = { status: "idle", message: "" };

export function CreateInventoryItemForm() {
  const [state, formAction, isPending] = useActionState(createInventoryItemAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">Inventory Catalog / inventory.create</p>
        <h2 className="font-display text-base font-bold text-ink">Add Inventory Item</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          name="code"
          required
          disabled={isPending}
          placeholder="Code (e.g. LIDAR-01)"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs uppercase"
        />
        <input
          name="name"
          required
          disabled={isPending}
          placeholder="Item name"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <input
          name="category"
          required
          disabled={isPending}
          placeholder="Category (e.g. Sensors)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <input
          name="location"
          required
          disabled={isPending}
          placeholder="Location (e.g. Lab Rack A)"
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
        <input
          name="quantityTotal"
          type="number"
          min={1}
          defaultValue={1}
          required
          disabled={isPending}
          placeholder="Qty"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isPending ? "Adding..." : "Add Item"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-red-700"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

export function BorrowInventoryForm({
  items,
}: {
  items: { id: string; code: string; name: string; quantity_available: number }[];
}) {
  const [state, formAction, isPending] = useActionState(borrowInventoryAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="label-mono text-signal-600">RPC / rpc_borrow_item</p>
        <h2 className="font-display text-base font-bold text-ink">Borrow Inventory Item</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <select
          name="itemId"
          required
          disabled={isPending}
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        >
          <option value="">Select item...</option>
          {items.map((item) => (
            <option key={item.id} value={item.id} disabled={item.quantity_available <= 0}>
              {item.code} — {item.name} ({item.quantity_available} avail)
            </option>
          ))}
        </select>
        <input
          name="borrowerMemberId"
          required
          disabled={isPending}
          placeholder="Borrower Member UUID"
          className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs"
        />
        <input
          name="quantity"
          type="number"
          min={1}
          defaultValue={1}
          required
          disabled={isPending}
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <input
          name="purpose"
          required
          disabled={isPending}
          placeholder="Purpose..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <input
          name="dueAt"
          type="datetime-local"
          required
          disabled={isPending}
          className="rounded-md border border-line bg-canvas px-3 py-2 text-xs"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
        >
          {isPending ? "Processing..." : "Record Borrow"}
        </button>
        {state.status !== "idle" && (
          <p className={`text-xs font-medium ${state.status === "ok" ? "text-emerald-700" : "text-signal-600"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

export function ReturnInventoryButton({ loanId }: { loanId: string }) {
  const [state, formAction, isPending] = useActionState(returnInventoryAction, INITIAL_STATE);

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="loanId" value={loanId} />
      <select
        name="conditionOnReturn"
        disabled={isPending}
        defaultValue="available"
        className="rounded border border-line bg-canvas px-2 py-1 text-xs"
      >
        <option value="available">available</option>
        <option value="damaged">damaged</option>
        <option value="under_maintenance">maintenance</option>
      </select>
      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-graphite-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
      >
        {isPending ? "Returning..." : "Return"}
      </button>
      {state.status === "error" && <span className="text-[11px] text-signal-600">{state.message}</span>}
    </form>
  );
}
