"use client";

import * as React from "react";
import { Archive, ArchiveRestore, Eye, FileText, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { documentCategories } from "@/data/mock/admin-seed";
import { documentsStore } from "@/data/mock/admin-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, makeId } from "@/lib/utils";
import type { DocumentStatus, OrgDocument } from "@/types";
import { documentSchema, type DocumentFormValues } from "../schemas";

export function DocumentsDirectory() {
  const { role, persona, period } = useMockSession();
  const [docs, setDocs] = documentsStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | DocumentStatus>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OrgDocument | null>(null);
  const [previewDoc, setPreviewDoc] = React.useState<OrgDocument | null>(null);
  const [deleting, setDeleting] = React.useState<OrgDocument | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentSchema) as never,
    defaultValues: {
      title: "",
      category: documentCategories[0],
      description: "",
      owner: persona.name,
      division: "",
      visibility: "members",
      status: "active",
      fileName: "",
      fileType: "PDF",
      fileSizeKb: 250,
    },
  });

  React.useEffect(() => {
    if (formOpen) {
      reset(
        editing
          ? {
              title: editing.title,
              category: editing.category,
              description: editing.description,
              owner: editing.owner,
              division: editing.division ?? "",
              visibility: editing.visibility,
              status: editing.status,
              fileName: editing.fileName,
              fileType: editing.fileType,
              fileSizeKb: editing.fileSizeKb,
            }
          : {
              title: "",
              category: documentCategories[0],
              description: "",
              owner: persona.name,
              division: "",
              visibility: "members",
              status: "active",
              fileName: "",
              fileType: "PDF",
              fileSizeKb: 250,
            },
      );
    }
  }, [formOpen, editing, persona.name, reset]);

  if (!can(role, "documents.read")) {
    return (
      <>
        <PageHeader title="Documents" />
        <PermissionRestricted />
      </>
    );
  }

  const filtered = docs.filter((d) => {
    if (categoryFilter !== "all" && d.category !== categoryFilter) return false;
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    return true;
  });

  function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setValue("fileName", file.name, { shouldValidate: true });
    const ext = file.name.split(".").pop()?.toUpperCase() || "FILE";
    setValue("fileType", ext.slice(0, 10));
    setValue("fileSizeKb", Math.max(1, Math.round(file.size / 1024)));
  }

  function onSubmit(values: DocumentFormValues) {
    const now = new Date().toISOString();
    if (editing) {
      setDocs((prev) =>
        prev.map((d) =>
          d.id === editing.id
            ? {
                ...d,
                ...values,
                division: values.division || null,
                version: d.version + 1,
                updatedAt: now,
              }
            : d,
        ),
      );
      toast.success("Document metadata updated", { description: values.title });
    } else {
      const created: OrgDocument = {
        id: makeId("doc"),
        periodId: period.id,
        ...values,
        division: values.division || null,
        version: 1,
        updatedAt: now,
      };
      setDocs((prev) => [created, ...prev]);
      toast.success("Document added (mock metadata)", { description: values.title });
    }
    setFormOpen(false);
  }

  function toggleArchive(doc: OrgDocument) {
    const next: DocumentStatus = doc.status === "archived" ? "active" : "archived";
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: next, updatedAt: new Date().toISOString() } : d)));
    toast.info(next === "archived" ? "Document archived" : "Document restored");
  }

  const columns: Column<OrgDocument>[] = [
    {
      key: "title",
      header: "Document",
      accessor: (d) => d.title,
      sortable: true,
      cell: (d) => (
        <div>
          <p className="font-bold text-ink">{d.title}</p>
          <p className="font-mono text-[11px] text-muted">
            {d.fileName} · {d.fileType} · {d.fileSizeKb} KB · v{d.version}
          </p>
        </div>
      ),
    },
    { key: "category", header: "Category", accessor: (d) => d.category, sortable: true, cell: (d) => <Badge tone="neutral">{d.category}</Badge> },
    { key: "owner", header: "Owner", accessor: (d) => d.owner, sortable: true },
    { key: "division", header: "Division", accessor: (d) => d.division ?? "All", sortable: true },
    { key: "updatedAt", header: "Updated", accessor: (d) => d.updatedAt, sortable: true, cell: (d) => <span className="tabular">{formatDate(d.updatedAt)}</span> },
    { key: "status", header: "Status", accessor: (d) => d.status, sortable: true, cell: (d) => <StatusBadge status={d.status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Administration · Period ${period.name}`}
        title="Document management"
        description="Organizational repository for statutes, work plans, SOPs, minutes and proposals."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Upload document
          </Button>
        }
      />

      <Alert tone="info" title="Mock file storage (Phase 3)">
        File uploads record metadata locally in the browser only. Private cloud storage with signed URLs is implemented in Phase 4.
      </Alert>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total documents" value={docs.length} caption="all periods" icon={FileText} />
        <StatCard label="Active" value={docs.filter((d) => d.status === "active").length} caption="published internally" icon={FolderOpen} />
        <StatCard label="Drafts" value={docs.filter((d) => d.status === "draft").length} caption="in review" icon={Pencil} />
        <StatCard label="Archived" value={docs.filter((d) => d.status === "archived").length} caption="historical records" icon={Archive} />
      </div>

      <DataTable
        caption="Document directory"
        data={filtered}
        columns={columns}
        getRowId={(d) => d.id}
        searchPlaceholder="Search title, file name, owner…"
        onRowClick={(d) => setPreviewDoc(d)}
        emptyTitle="No documents found"
        filters={
          <div className="flex flex-wrap gap-2">
            <div className="w-44">
              <Select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All categories</option>
                {documentCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | DocumentStatus)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>
        }
        rowActions={(d) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${d.title}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setPreviewDoc(d)}>
                <Eye /> Preview & details
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setEditing(d);
                  setFormOpen(true);
                }}
              >
                <Pencil /> Edit metadata
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => toggleArchive(d)}>
                {d.status === "archived" ? <ArchiveRestore /> : <Archive />}
                {d.status === "archived" ? "Restore" : "Archive"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => setDeleting(d)}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Upload / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit document metadata" : "Upload document (mock)"}
          description="Select a file to populate metadata, or enter details manually."
          size="lg"
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <div className="rounded-md border border-dashed border-line-strong bg-canvas p-4">
                <label className="flex cursor-pointer items-center gap-3 text-[13px] font-semibold">
                  <Upload className="size-4 text-signal-600" />
                  <span>Choose a local file to read filename & size (not uploaded to a server)</span>
                  <input type="file" className="sr-only" onChange={onFilePicked} />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" htmlFor="doc-title" required error={errors.title?.message}>
                  <Input id="doc-title" invalid={!!errors.title} {...register("title")} />
                </Field>
                <Field label="Category" htmlFor="doc-cat" required error={errors.category?.message}>
                  <Select id="doc-cat" {...register("category")}>
                    {documentCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Owner" htmlFor="doc-owner" required error={errors.owner?.message}>
                  <Input id="doc-owner" invalid={!!errors.owner} {...register("owner")} />
                </Field>
                <Field label="Division" htmlFor="doc-div">
                  <Select id="doc-div" {...register("division")}>
                    <option value="">Organization-wide</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Visibility" htmlFor="doc-vis">
                  <Select id="doc-vis" {...register("visibility")}>
                    <option value="public">Public</option>
                    <option value="members">All members</option>
                    <option value="division">Division only</option>
                    <option value="restricted">Restricted (Leadership)</option>
                  </Select>
                </Field>
                <Field label="Status" htmlFor="doc-status">
                  <Select id="doc-status" {...register("status")}>
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </Select>
                </Field>
                <Field label="File name" htmlFor="doc-fname" required error={errors.fileName?.message}>
                  <Input id="doc-fname" invalid={!!errors.fileName} placeholder="document.pdf" {...register("fileName")} />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Type" htmlFor="doc-ftype" required error={errors.fileType?.message}>
                    <Input id="doc-ftype" {...register("fileType")} />
                  </Field>
                  <Field label="Size (KB)" htmlFor="doc-fsize" required error={errors.fileSizeKb?.message}>
                    <Input id="doc-fsize" type="number" {...register("fileSizeKb")} />
                  </Field>
                </div>
              </div>
              <Field label="Description" htmlFor="doc-desc" required error={errors.description?.message}>
                <Textarea id="doc-desc" invalid={!!errors.description} {...register("description")} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {editing ? "Save changes" : "Save document"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent
          title={previewDoc?.title ?? "Document preview"}
          description={previewDoc ? `${previewDoc.fileName} · ${previewDoc.fileType} · ${previewDoc.fileSizeKb} KB` : undefined}
          size="lg"
        >
          {previewDoc && (
            <DialogBody className="space-y-4">
              <div className="grid gap-3 rounded-md border border-line bg-canvas p-4 text-[13px] sm:grid-cols-2">
                <div>
                  <p className="label-mono text-muted">Category</p>
                  <p className="font-bold">{previewDoc.category}</p>
                </div>
                <div>
                  <p className="label-mono text-muted">Owner</p>
                  <p className="font-bold">{previewDoc.owner}</p>
                </div>
                <div>
                  <p className="label-mono text-muted">Division</p>
                  <p className="font-bold">{previewDoc.division ?? "Organization-wide"}</p>
                </div>
                <div>
                  <p className="label-mono text-muted">Status & Visibility</p>
                  <div className="mt-1 flex gap-1.5">
                    <StatusBadge status={previewDoc.status} />
                    <Badge tone="outline">{previewDoc.visibility}</Badge>
                  </div>
                </div>
              </div>
              <p className="text-[13px] text-muted">{previewDoc.description}</p>
              <div className="rounded-md border border-dashed border-line-strong bg-neutral-100/60 p-8 text-center">
                <FileText className="mx-auto size-8 text-charcoal-400" />
                <p className="mt-2 font-display text-sm font-bold">Document preview placeholder</p>
                <p className="mt-1 text-xs text-muted">
                  Real PDF/file streaming from private storage will render here in Phase 4.
                </p>
              </div>
            </DialogBody>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete document?"
        description={deleting ? `Remove "${deleting.title}" from the mock document repository?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setDocs((prev) => prev.filter((d) => d.id !== deleting.id));
          toast.success("Document removed");
        }}
      />
    </div>
  );
}
