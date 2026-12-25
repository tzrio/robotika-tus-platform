import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchDocumentsDirectory } from "@/lib/supabase/repositories/administration-rms";

export const metadata: Metadata = { title: "Documents" };

export default async function PortalDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; visibility?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const res = await fetchDocumentsDirectory({
    q: sp.q,
    category: sp.category,
    status: sp.status,
    visibility: sp.visibility,
    page,
    pageSize: 20,
  });

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>documents.read</code>) to view documents.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load documents">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Administration</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Documents</h1>
        <p className="mt-1 text-sm text-muted">
          Live document archive scoped by PostgreSQL RLS ({total} total). Restricted documents remain fail-closed.
        </p>
      </div>

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-5">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search title or description..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <input
          name="category"
          defaultValue={sp.category ?? ""}
          placeholder="Category..."
          className="rounded-md border border-line bg-canvas px-3 py-2 text-sm"
        />
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
        <select name="visibility" defaultValue={sp.visibility ?? ""} className="rounded-md border border-line bg-canvas px-3 py-2 text-sm">
          <option value="">All visibilities</option>
          <option value="public">Public</option>
          <option value="members">Members</option>
          <option value="division">Division</option>
          <option value="restricted">Restricted</option>
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No documents found">
          No document records match the current filter or active RLS visibility scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Visibility</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">File Metadata</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((doc) => (
                <tr key={doc.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{doc.title}</p>
                    <p className="text-xs text-muted">
                      v{doc.version} {doc.division_name ? `· ${doc.division_name}` : ""} {doc.period_name ? `· ${doc.period_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">{doc.category}</td>
                  <td className="px-4 py-3">
                    <Badge tone={doc.visibility === "restricted" ? "warn" : "neutral"}>{doc.visibility}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={doc.status === "active" ? "ok" : "neutral"}>{doc.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {doc.file_name ? `${doc.file_name} (${doc.mime_type ?? "file"})` : "-"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(doc.updated_at).toLocaleDateString("id-ID")}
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
              <Link
                href={`/portal/documents?page=${page - 1}`}
                className="rounded border border-line px-3 py-1.5 hover:bg-surface"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/portal/documents?page=${page + 1}`}
                className="rounded border border-line px-3 py-1.5 hover:bg-surface"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
