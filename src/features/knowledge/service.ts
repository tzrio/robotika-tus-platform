import type { KnowledgeArticle } from "@/types";
import type { ArticleFormValues } from "./schemas";
import { makeId } from "@/lib/utils";

export function slugifyArticle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function parseTags(tagsText: string): string[] {
  return tagsText
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

/** Update an article while preserving its full revision history (never overwrites previous revisions). */
export function updateArticleWithRevision(
  existing: KnowledgeArticle,
  values: ArticleFormValues,
  divisionName: string,
  editedBy: string,
): KnowledgeArticle {
  const now = new Date().toISOString();
  const revision = {
    id: makeId("rev"),
    editedBy,
    editedAt: now,
    summary: values.revisionNote?.trim() || "Updated article content",
    previousTitle: existing.title,
    previousContent: existing.content,
  };
  return {
    ...existing,
    title: values.title.trim(),
    slug: slugifyArticle(values.title),
    summary: values.summary.trim(),
    content: values.content.trim(),
    category: values.category,
    divisionId: values.divisionId || null,
    divisionName,
    projectId: values.projectId || null,
    tags: parseTags(values.tagsText),
    status: values.status,
    updatedAt: now,
    revisions: [revision, ...existing.revisions],
  };
}
