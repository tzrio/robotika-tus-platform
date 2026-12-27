import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchInventoryDirectory } from "@/lib/supabase/repositories/administration-rms";
import { BorrowInventoryForm, CreateInventoryItemForm, ReturnInventoryButton } from "./inventory-mutation-controls";

export const metadata: Metadata = { title: "Inventory" };

export default async function PortalInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; condition?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, canCreate] = await Promise.all([
    fetchInventoryDirectory({
      q: sp.q,
      category: sp.category,
      condition: sp.condition,
      page,
      pageSize: 20,
    }),
    checkServerPermission("inventory.create"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>inventory.read</code>) to view inventory.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load inventory">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize, loans, permissions } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Administration</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Inventory</h1>
        <p className="mt-1 text-sm text-muted">
          Live lab inventory ({total} items). Stock borrowing and returns are processed atomically via <code>rpc_borrow_item</code> and <code>rpc_return_item</code>.
        </p>
      </div>

      {canCreate && <CreateInventoryItemForm />}

      {permissions.canUpdate && <BorrowInventoryForm items={items} />}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search code, name, location..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <input
          name="category"
          defaultValue={sp.category ?? ""}
          placeholder="Category..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="condition" defaultValue={sp.condition ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All conditions</option>
          <option value="available">Available</option>
          <option value="borrowed">Borrowed</option>
          <option value="damaged">Damaged</option>
          <option value="under_maintenance">Under Maintenance</option>
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No inventory items found">
          No inventory items match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Code / Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <Link href={`/portal/inventory/${item.id}`} className="group block">
                      <p className="font-mono text-xs text-signal-600">{item.code}</p>
                      <p className="font-semibold text-ink group-hover:underline">{item.name}</p>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs">{item.category}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {item.quantity_available} / {item.quantity_total}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={item.condition === "available" ? "ok" : item.condition === "damaged" ? "signal" : "warn"}>
                      {item.condition}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{item.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold">Recent Loans ({loans.length})</h2>
        {loans.length === 0 ? (
          <Alert tone="info" title="No loan records">
            No inventory loan records available in your RLS scope.
          </Alert>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Borrower</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Due</th>
                  {permissions.canUpdate && <th className="px-4 py-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-canvas/60">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-signal-600">{loan.item_code}</span>{" "}
                      <span className="font-semibold text-ink">{loan.item_name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">{loan.borrower_name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{loan.quantity}</td>
                    <td className="px-4 py-3">
                      <Badge tone={loan.status === "returned" ? "ok" : "warn"}>{loan.status}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {new Date(loan.due_at).toLocaleDateString("id-ID")}
                    </td>
                    {permissions.canUpdate && (
                      <td className="px-4 py-3">
                        {loan.status === "borrowed" ? (
                          <ReturnInventoryButton loanId={loan.id} />
                        ) : (
                          <span className="text-xs text-muted">Returned</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={`/portal/inventory?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/inventory?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
