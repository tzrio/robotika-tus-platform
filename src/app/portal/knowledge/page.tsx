import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { checkServerPermission } from "@/lib/supabase/auth";
import { fetchKnowledgeDirectory } from "@/lib/supabase/repositories/engineering-analytics-rms";
import { CreateKnowledgeForm } from "./knowledge-mutation-controls";

export const metadata: Metadata = { title: "Knowledge Base" };

export default async function PortalKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page ?? "1") || 1;
  const [res, canCreate] = await Promise.all([
    fetchKnowledgeDirectory({
      q: sp.q,
      category: sp.category,
      status: sp.status,
      page,
      pageSize: 20,
    }),
    checkServerPermission("knowledge.create"),
  ]);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>knowledge.read</code>) to view the knowledge base.
      </Alert>
    );
  }

  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load knowledge base">
        {res.message}
      </Alert>
    );
  }

  const { items, total, pageSize } = res.data;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <p className="label-mono text-signal-600">RMS / Engineering</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">Knowledge Base</h1>
        <p className="mt-1 text-sm text-muted">Technical articles &amp; engineering documentation scoped by PostgreSQL RLS ({total} total).</p>
      </div>

      {canCreate && <CreateKnowledgeForm />}

      <form method="GET" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Search title, summary, or tag..."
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
          <option value="in_review">In Review</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" className="rounded-md bg-graphite-900 px-4 py-2 text-xs font-bold text-white hover:bg-graphite-800">
          Filter
        </button>
      </form>

      {items.length === 0 ? (
        <Alert tone="info" title="No articles found">
          No knowledge articles match the current filter or active RLS scope.
        </Alert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Article</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Tags</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((a) => (
                <tr key={a.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{a.title}</p>
                    <p className="line-clamp-1 text-xs text-muted">{a.summary}</p>
                    <p className="text-[11px] text-muted">
                      {a.division_name ?? "General"} {a.project_name ? `· ${a.project_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">{a.category}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {a.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} tone="neutral">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={a.status === "published" ? "ok" : "neutral"}>{a.status}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(a.updated_at).toLocaleDateString("id-ID")}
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
              <Link href={`/portal/knowledge?page=${page - 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/portal/knowledge?page=${page + 1}`} className="rounded border border-line px-3 py-1.5 hover:bg-surface">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
