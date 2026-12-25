import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { fetchKnowledgeDetail } from "@/lib/supabase/repositories/dashboard-and-details";

export const metadata: Metadata = { title: "Knowledge Article" };

export default async function KnowledgeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetchKnowledgeDetail(id);

  if (res.status === "forbidden") {
    return (
      <Alert tone="error" title="Access Restricted">
        You do not have permission (<code>knowledge.read</code>) to view this article.
      </Alert>
    );
  }
  if (res.status === "not_found") notFound();
  if (res.status === "error") {
    return (
      <Alert tone="error" title="Failed to load article">
        {res.message}
      </Alert>
    );
  }

  const a = res.data;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-mono text-signal-600">{a.category}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{a.title}</h1>
        </div>
        <Link href="/portal/knowledge" className="text-xs font-semibold text-muted hover:text-ink">
          ← Back to Knowledge Base
        </Link>
      </div>
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone={a.status === "published" ? "ok" : "neutral"}>{a.status}</Badge>
          {a.tags.map((t) => (
            <Badge key={t} tone="neutral">
              {t}
            </Badge>
          ))}
        </div>
        <p className="text-sm font-medium text-muted">{a.summary}</p>
        <div className="whitespace-pre-wrap rounded border border-line bg-canvas p-4 text-sm text-ink">{a.content}</div>
      </div>
    </div>
  );
}
