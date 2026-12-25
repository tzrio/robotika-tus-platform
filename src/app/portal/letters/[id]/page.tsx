import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchLetterDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Letter Detail" };

export default async function LetterDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchLetterDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>letters.read</code>) to view this letter.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load letter">
        {res.message}
      </Alert>
    );
  }

  const l = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">
            {l.issued_number ?? "UNISSUED"} · {l.category_code} ({l.category_name})
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{l.subject}</h1>
        </div>
        <Link href="/portal/letters" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Letters
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={l.status === "issued" || l.status === "approved" ? "ok" : "neutral"}>{l.status}</Badge>
          <Badge tone="neutral">{l.direction}</Badge>
          <Badge tone="neutral">signature: {l.signature_status}</Badge>
        </div>
        <div className="grid gap-2 text-xs text-muted sm:grid-cols-2">
          <p>
            To: <strong className="text-ink">{l.recipient}</strong>
          </p>
          <p>
            From: <strong className="text-ink">{l.sender}</strong>
          </p>
        </div>
        <div className="whitespace-pre-wrap rounded border border-line bg-canvas p-4 text-sm text-ink">{l.body}</div>
        <div>
          <p className="label-mono text-muted">Approval Trail ({l.approvals.length})</p>
          {l.approvals.length === 0 ? (
            <p className="mt-1 text-xs text-muted">No approval decisions recorded yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs">
              {l.approvals.map((a) => (
                <li key={a.id} className="rounded border border-line bg-canvas px-3 py-2">
                  <strong className="uppercase">{a.decision}</strong> ·{" "}
                  <span className="font-mono text-muted">{new Date(a.decided_at).toLocaleString("id-ID")}</span>
                  {a.note ? ` — ${a.note}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
