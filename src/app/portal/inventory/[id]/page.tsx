import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ReturnInventoryButton } from "../inventory-mutation-controls";

export const metadata: Metadata = { title: "Inventory Item Detail" };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PortalInventoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) notFound();

  const [canRead, canUpdate] = await Promise.all([
    checkServerPermission("inventory.read"),
    checkServerPermission("inventory.update"),
  ]);

  if (!canRead) {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>inventory.read</code>) to view inventory details.
      </Alert>
    );
  }

  const supabase = await createSupabaseServerClient();
  const [itemRes, loansRes] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("id, code, name, category, quantity_total, quantity_available, condition, location, created_at, updated_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("inventory_loans")
      .select("id, quantity, purpose, borrowed_at, due_at, returned_at, status, condition_on_return")
      .eq("item_id", id)
      .order("borrowed_at", { ascending: false })
      .limit(50),
  ]);

  if (itemRes.error || !itemRes.data) {
    notFound();
  }

  const item = itemRes.data;
  const loans = loansRes.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-mono text-signal-600">RMS / Inventory / {item.code}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{item.name}</h1>
        </div>
        <Link
          href="/portal/inventory"
          className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:bg-canvas"
        >
          Back to Inventory
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-muted">Category</p>
          <p className="mt-1 font-semibold text-ink">{item.category}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-muted">Stock (Available / Total)</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-ink">
            {item.quantity_available} / {item.quantity_total}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-muted">Condition</p>
          <div className="mt-1">
            <Badge tone={item.condition === "available" ? "ok" : item.condition === "damaged" ? "signal" : "warn"}>
              {item.condition}
            </Badge>
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-muted">Location</p>
          <p className="mt-1 font-semibold text-ink">{item.location}</p>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold">Loan History ({loans.length})</h2>
        {loans.length === 0 ? (
          <Alert tone="info" title="No loan history">
            This item has no recorded loan transactions yet.
          </Alert>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Borrowed</th>
                  <th className="px-4 py-3">Due</th>
                  {canUpdate && <th className="px-4 py-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-canvas/60">
                    <td className="px-4 py-3 text-xs text-ink">{loan.purpose}</td>
                    <td className="px-4 py-3 font-mono text-xs">{loan.quantity}</td>
                    <td className="px-4 py-3">
                      <Badge tone={loan.status === "returned" ? "ok" : "warn"}>{loan.status}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {new Date(loan.borrowed_at).toLocaleDateString("id-ID")}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {new Date(loan.due_at).toLocaleDateString("id-ID")}
                    </td>
                    {canUpdate && (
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
    </div>
  );
}
