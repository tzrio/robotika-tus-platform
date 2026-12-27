import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchLettersDirectory } from "@/lib/supabase/repositories/administration-rms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Letters" };

export default async function PortalLettersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const res = await fetchLettersDirectory({
    q: sp.q,
    status: sp.status,
    category: sp.category,
    page,
    pageSize: 20,
  });

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>letters.read</code>) to view official letters.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load letters">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize, permissions } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const supabase = await createSupabaseServerClient();
  const [settingsRes, categoriesRes] = await Promise.all([
    supabase
      .from("organization_settings")
      .select("key, value")
      .in("key", ["letter_number_format", "letter_approver_position_codes"]),
    supabase
      .from("letter_categories")
      .select("code, numeric_code, name")
      .order("numeric_code", { ascending: true }),
  ]);

  const settingsMap = new Map<string, unknown>(
    (settingsRes.data ?? []).map((row) => [row.key as string, row.value])
  );
  const letterFormat = typeof settingsMap.get("letter_number_format") === "string"
    ? String(settingsMap.get("letter_number_format"))
    : null;
  const approverCodes = Array.isArray(settingsMap.get("letter_approver_position_codes"))
    ? (settingsMap.get("letter_approver_position_codes") as string[])
    : [];
  const workflowConfigured = Boolean(letterFormat && approverCodes.length > 0);
  const categories = (categoriesRes.data ?? []) as Array<{
    code: string;
    numeric_code: string;
    name: string;
  }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">RMS / Administration</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Letters</h1>
          <p className="mt-1 text-sm text-muted">
            Live official correspondence ({total} total). Issuance is enforced atomically via <code>rpc_issue_letter</code>; approval requires active Chairperson or Vice Chairperson without self-approval.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {permissions.canCreate && <Badge tone="info">letters.create</Badge>}
          {permissions.canApprove && <Badge tone="warn">letters.approve</Badge>}
          {permissions.canIssue && <Badge tone="ok">letters.issue</Badge>}
        </div>
      </div>

      {!workflowConfigured ? (
        <Alert tone="warn" title="Approval &amp; Issuance Workflow Pending Organizational Configuration">
          Official letter approval and numbering actions remain disabled until{" "}
          <code>organization_settings[&apos;letter_number_format&apos;]</code> and{" "}
          <code>organization_settings[&apos;letter_approver_position_codes&apos;]</code> are confirmed and configured.
        </Alert>
      ) : (
        <Alert tone="ok" title="Official Letter Numbering &amp; Approval Active">
          Active format: <code>{letterFormat}</code> · Approved signers:{" "}
          <code>{approverCodes.join(", ")}</code> ({categories.length} official categories loaded).
        </Alert>
      )}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search subject, number, recipient..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="issued">Issued</option>
          <option value="archived">Archived</option>
          <option value="void">Void</option>
        </select>
        <select name="category" defaultValue={sp.category ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All categories ({categories.length})</option>
          {categories.map((cat) => (
            <option key={cat.code} value={cat.code}>
              {cat.numeric_code} · {cat.code} — {cat.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No letters found">
          No letter records match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Number / Subject</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Recipient / Sender</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Approvals</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((letter) => (
                <tr key={letter.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-signal-600">{letter.issued_number ?? "UNISSUED"}</p>
                    <p className="font-semibold text-ink">{letter.subject}</p>
                    <p className="text-xs text-muted">
                      {letter.direction} {letter.period_name ? `· ${letter.period_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-mono font-semibold">{letter.category_code}</span>
                    <div className="text-muted">{letter.category_name}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-ink">To: {letter.recipient}</p>
                    <p className="text-muted">From: {letter.sender}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={letter.status === "issued" || letter.status === "approved" ? "ok" : letter.status === "rejected" || letter.status === "void" ? "signal" : "neutral"}>
                      {letter.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {letter.approvals.length > 0
                      ? `${letter.approvals.length} record(s)`
                      : "None"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(letter.created_at).toLocaleDateString("id-ID")}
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
              <Link href={`/portal/letters?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/letters?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
