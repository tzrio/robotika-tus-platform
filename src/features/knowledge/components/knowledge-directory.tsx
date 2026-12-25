"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, Eye, FileEdit, MoreHorizontal, Pencil, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { knowledgeCategories } from "@/data/mock/phase3-seed";
import { knowledgeStore, projectsStore } from "@/data/mock/phase3-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, makeId } from "@/lib/utils";
import type { KnowledgeArticle, KnowledgeStatus } from "@/types";
import { articleSchema, type ArticleFormValues } from "../schemas";
import { parseTags, slugifyArticle, updateArticleWithRevision } from "../service";

export function KnowledgeDirectory() {
  const router = useRouter();
  const { role, persona } = useMockSession();
  const [articles, setArticles] = knowledgeStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [projects] = projectsStore.useStore();

  const [catFilter, setCatFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | KnowledgeStatus>("all");
  const [tagFilter, setTagFilter] = React.useState("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<KnowledgeArticle | null>(null);
  const [deleting, setDeleting] = React.useState<KnowledgeArticle | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      title: "",
      summary: "",
      content: "",
      category: knowledgeCategories[0],
      divisionId: "",
      projectId: "",
      tagsText: "",
      status: "draft",
      revisionNote: "",
    },
  });

  React.useEffect(() => {
    if (formOpen) {
      reset(
        editing
          ? {
              title: editing.title,
              summary: editing.summary,
              content: editing.content,
              category: editing.category,
              divisionId: editing.divisionId ?? "",
              projectId: editing.projectId ?? "",
              tagsText: editing.tags.join(", "),
              status: editing.status,
              revisionNote: "",
            }
          : {
              title: "",
              summary: "",
              content: "",
              category: knowledgeCategories[0],
              divisionId: "",
              projectId: "",
              tagsText: "",
              status: "draft",
              revisionNote: "",
            },
      );
    }
  }, [formOpen, editing, reset]);

  if (!can(role, "knowledge.read")) {
    return (
      <>
        <PageHeader title="Knowledge Base" />
        <PermissionRestricted />
      </>
    );
  }

  const allTags = Array.from(new Set(articles.flatMap((a) => a.tags))).sort();
  const filtered = articles.filter((a) => {
    if (catFilter !== "all" && a.category !== catFilter) return false;
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (tagFilter !== "all" && !a.tags.includes(tagFilter)) return false;
    return true;
  });

  function onSubmit(values: ArticleFormValues) {
    const div = divisions.find((d) => d.id === values.divisionId);
    const divisionName = div?.name ?? "Organization-wide";
    if (editing) {
      const updated = updateArticleWithRevision(editing, values, divisionName, persona.name);
      setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      toast.success("Article updated & revision saved");
    } else {
      const now = new Date().toISOString();
      const created: KnowledgeArticle = {
        id: makeId("kb"),
        slug: slugifyArticle(values.title),
        title: values.title.trim(),
        summary: values.summary.trim(),
        content: values.content.trim(),
        category: values.category,
        authorMemberId: "m-001",
        authorName: persona.name,
        divisionId: values.divisionId || null,
        divisionName,
        projectId: values.projectId || null,
        tags: parseTags(values.tagsText),
        status: values.status,
        createdAt: now,
        updatedAt: now,
        revisions: [],
      };
      setArticles((prev) => [created, ...prev]);
      toast.success("Article created");
    }
    setFormOpen(false);
  }

  const columns: Column<KnowledgeArticle>[] = [
    {
      key: "title",
      header: "Article",
      accessor: (a) => a.title,
      sortable: true,
      cell: (a) => (
        <div>
          <p className="font-bold text-ink">{a.title}</p>
          <p className="line-clamp-1 text-xs text-muted">{a.summary}</p>
        </div>
      ),
    },
    { key: "category", header: "Category", accessor: (a) => a.category, sortable: true, cell: (a) => <Badge tone="neutral">{a.category}</Badge> },
    { key: "divisionName", header: "Division", accessor: (a) => a.divisionName, sortable: true },
    { key: "authorName", header: "Author", accessor: (a) => a.authorName, sortable: true },
    { key: "updatedAt", header: "Updated", accessor: (a) => a.updatedAt, sortable: true, cell: (a) => <span className="tabular">{formatDate(a.updatedAt)}</span> },
    { key: "status", header: "Status", accessor: (a) => a.status, sortable: true, cell: (a) => <StatusBadge status={a.status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Engineering · Knowledge Management"
        title="Knowledge base"
        description="Technical guides, SOPs, tutorials and administrative documentation preserved across periods."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> New article
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total articles" value={articles.length} caption="knowledge repository" icon={BookOpen} />
        <StatCard label="Published" value={articles.filter((a) => a.status === "published").length} caption="available internally" icon={CheckCircle2} />
        <StatCard label="In review" value={articles.filter((a) => a.status === "in_review").length} caption="awaiting check" icon={FileEdit} />
        <StatCard label="Tags" value={allTags.length} caption="topics indexed" icon={Pencil} />
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="label-mono mr-1 text-muted">Tags:</span>
          <button
            type="button"
            onClick={() => setTagFilter("all")}
            className={`rounded-sm border px-2 py-0.5 text-xs font-semibold ${tagFilter === "all" ? "border-graphite-900 bg-graphite-900 text-white" : "border-line-strong bg-surface text-muted"}`}
          >
            All
          </button>
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter(t)}
              className={`rounded-sm border px-2 py-0.5 text-xs font-semibold ${tagFilter === t ? "border-signal-600 bg-signal-600 text-white" : "border-line-strong bg-surface text-muted"}`}
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      <DataTable
        caption="Knowledge base articles"
        data={filtered}
        columns={columns}
        getRowId={(a) => a.id}
        searchText={(a) => `${a.title} ${a.summary} ${a.content} ${a.tags.join(" ")} ${a.authorName}`}
        searchPlaceholder="Search title, content, tags…"
        onRowClick={(a) => router.push(`/portal/knowledge/${a.id}`)}
        emptyTitle="No articles found"
        filters={
          <div className="flex flex-wrap gap-2">
            <div className="w-48">
              <Select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                <option value="all">All categories</option>
                {knowledgeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | KnowledgeStatus)}>
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>
        }
        rowActions={(a) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${a.title}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => router.push(`/portal/knowledge/${a.id}`)}>
                <Eye /> Read article
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setEditing(a);
                  setFormOpen(true);
                }}
              >
                <Pencil /> Edit & revise
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => setDeleting(a)}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit article (creates revision)" : "Create knowledge article"}
          description="Supports Markdown headings (#, ##), bulleted lists (-), and numbered lists (1.)."
          size="lg"
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <Field label="Title" htmlFor="kb-title" required error={errors.title?.message}>
                <Input id="kb-title" invalid={!!errors.title} {...register("title")} />
              </Field>
              <Field label="Summary" htmlFor="kb-sum" required error={errors.summary?.message}>
                <Input id="kb-sum" invalid={!!errors.summary} {...register("summary")} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="kb-cat" required>
                  <Select id="kb-cat" {...register("category")}>
                    {knowledgeCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Status" htmlFor="kb-status">
                  <Select id="kb-status" {...register("status")}>
                    <option value="draft">Draft</option>
                    <option value="in_review">In Review</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </Select>
                </Field>
                <Field label="Related division" htmlFor="kb-div">
                  <Select id="kb-div" {...register("divisionId")}>
                    <option value="">Organization-wide</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Related project (optional)" htmlFor="kb-proj">
                  <Select id="kb-proj" {...register("projectId")}>
                    <option value="">None</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Tags (comma-separated)" htmlFor="kb-tags">
                <Input id="kb-tags" placeholder="ros2, safety, pcb" {...register("tagsText")} />
              </Field>
              <Field label="Content" htmlFor="kb-content" required error={errors.content?.message}>
                <Textarea id="kb-content" className="min-h-40 font-mono text-xs" invalid={!!errors.content} {...register("content")} />
              </Field>
              {editing && (
                <Field label="Revision note" htmlFor="kb-revnote" hint="Recorded in revision history">
                  <Input id="kb-revnote" placeholder="What changed in this revision?" {...register("revisionNote")} />
                </Field>
              )}
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {editing ? "Save revision" : "Create article"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete article?"
        description={deleting ? `Remove "${deleting.title}" from the mock Knowledge Base?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setArticles((prev) => prev.filter((a) => a.id !== deleting.id));
          toast.success("Article deleted");
        }}
      />
    </div>
  );
}
