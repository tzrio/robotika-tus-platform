"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { knowledgeStore, projectsStore } from "@/data/mock/phase3-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";

export function KnowledgeDetailView({ id }: { id: string }) {
  const { role } = useMockSession();
  const [articles] = knowledgeStore.useStore();
  const [projects] = projectsStore.useStore();

  if (!can(role, "knowledge.read")) {
    return (
      <>
        <PageHeader title="Knowledge Base" />
        <PermissionRestricted />
      </>
    );
  }

  const article = articles.find((a) => a.id === id);
  if (!article) {
    return (
      <div className="space-y-4">
        <PageHeader title="Article not found" />
        <EmptyState title="Article not found" action={{ label: "Back to Knowledge Base", href: "/portal/knowledge" }} />
      </div>
    );
  }

  const linkedProject = projects.find((p) => p.id === article.projectId);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${article.category} · ${article.divisionName}`}
        title={article.title}
        description={article.summary}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/portal/knowledge">
              <ArrowLeft /> Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Article" className="lg:col-span-2">
          <div className="prose-sm space-y-3 whitespace-pre-line text-[14px] leading-relaxed text-ink">
            {article.content}
          </div>
          {article.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-1.5 border-t border-line pt-4">
              {article.tags.map((t) => (
                <Badge key={t} tone="outline">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Metadata">
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-muted">Status</dt>
                <dd>
                  <StatusBadge status={article.status} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Author</dt>
                <dd className="font-bold">{article.authorName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Division</dt>
                <dd className="font-semibold">{article.divisionName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Updated</dt>
                <dd className="tabular">{formatDate(article.updatedAt)}</dd>
              </div>
              {linkedProject && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Project</dt>
                  <dd>
                    <Link href={`/portal/projects/${linkedProject.id}`} className="font-bold text-signal-600 hover:underline">
                      {linkedProject.name}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </Panel>

          <Panel title="Revision history" description={`${article.revisions.length} recorded revisions`} flush>
            {article.revisions.length === 0 ? (
              <p className="p-4 text-xs text-muted">Initial version — no revisions yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {article.revisions.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-ink">
                      <History className="size-3.5 text-signal-600" />
                      {r.editedBy}
                    </div>
                    <p className="mt-1 text-muted">{r.summary}</p>
                    <p className="tabular mt-0.5 text-[11px] text-charcoal-400">{formatDateTime(r.editedAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
