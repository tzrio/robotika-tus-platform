"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, Eye, FileCheck2, Mail, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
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
import { letterCategories } from "@/data/mock/admin-seed";
import { lettersStore } from "@/data/mock/admin-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, makeId } from "@/lib/utils";
import type { LetterCategoryCode, LetterStatus, OrgLetter } from "@/types";
import { letterSchema, type LetterFormValues } from "../schemas";

export function LettersDirectory() {
  const router = useRouter();
  const { role, persona, period } = useMockSession();
  const [letters, setLetters] = lettersStore.useStore();

  const [catFilter, setCatFilter] = React.useState<"all" | LetterCategoryCode>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | LetterStatus>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OrgLetter | null>(null);
  const [deleting, setDeleting] = React.useState<OrgLetter | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LetterFormValues>({
    resolver: zodResolver(letterSchema),
    defaultValues: { direction: "outgoing", categoryCode: "SU", subject: "", recipient: "", sender: "Sekretaris Robotika TUS", body: "" },
  });

  React.useEffect(() => {
    if (formOpen) {
      reset(
        editing
          ? {
              direction: editing.direction,
              categoryCode: editing.categoryCode,
              subject: editing.subject,
              recipient: editing.recipient,
              sender: editing.sender,
              body: editing.body,
            }
          : { direction: "outgoing", categoryCode: "SU", subject: "", recipient: "", sender: "Sekretaris Robotika TUS", body: "" },
      );
    }
  }, [formOpen, editing, reset]);

  if (!can(role, "letters.read")) {
    return (
      <>
        <PageHeader title="Letters" />
        <PermissionRestricted />
      </>
    );
  }

  const filtered = letters.filter((l) => {
    if (catFilter !== "all" && l.categoryCode !== catFilter) return false;
    if (statusFilter !== "all" && l.status !== statusFilter) return false;
    return true;
  });

  function onSubmit(values: LetterFormValues) {
    if (editing) {
      setLetters((prev) => prev.map((l) => (l.id === editing.id ? { ...l, ...values } : l)));
      toast.success("Letter updated");
    } else {
      const created: OrgLetter = {
        id: makeId("let"),
        periodId: period.id,
        ...values,
        status: "draft",
        signatureStatus: "unsigned",
        issuedNumber: null,
        issuedYear: null,
        sequenceNo: null,
        createdBy: persona.name,
        createdAt: new Date().toISOString(),
      };
      setLetters((prev) => [created, ...prev]);
      toast.success("Draft letter created");
    }
    setFormOpen(false);
  }

  const columns: Column<OrgLetter>[] = [
    {
      key: "subject",
      header: "Letter",
      accessor: (l) => l.subject,
      sortable: true,
      cell: (l) => (
        <div>
          <p className="font-bold text-ink">{l.subject}</p>
          <p className="font-mono text-[11px] text-muted">{l.issuedNumber ?? "Number not yet issued"}</p>
        </div>
      ),
    },
    {
      key: "categoryCode",
      header: "Category",
      accessor: (l) => l.categoryCode,
      sortable: true,
      cell: (l) => {
        const cat = letterCategories.find((c) => c.code === l.categoryCode);
        return (
          <Badge tone="neutral">
            {l.categoryCode} / {cat?.numericCode}
          </Badge>
        );
      },
    },
    { key: "recipient", header: "Recipient", accessor: (l) => l.recipient, sortable: true },
    { key: "createdAt", header: "Created", accessor: (l) => l.createdAt, sortable: true, cell: (l) => <span className="tabular">{formatDate(l.createdAt)}</span> },
    { key: "status", header: "Status", accessor: (l) => l.status, sortable: true, cell: (l) => <StatusBadge status={l.status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Administration · Period ${period.name}`}
        title="Letter management"
        description="Correspondence drafting, annual-reset numbering (SK, SU, SPm, SPb, SPp, SPn), approval and PDF preview."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Create letter
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total letters" value={letters.length} caption={`period ${period.name}`} icon={Mail} />
        <StatCard label="Issued" value={letters.filter((l) => l.status === "issued").length} caption="unique numbers assigned" icon={FileCheck2} />
        <StatCard label="Pending approval" value={letters.filter((l) => l.status === "pending_approval").length} caption="awaiting review" icon={Pencil} />
        <StatCard label="Archived" value={letters.filter((l) => l.status === "archived").length} caption="archived records" icon={Archive} />
      </div>

      <DataTable
        caption="Letters directory"
        data={filtered}
        columns={columns}
        getRowId={(l) => l.id}
        searchPlaceholder="Search subject, number, recipient…"
        onRowClick={(l) => router.push(`/portal/letters/${l.id}`)}
        emptyTitle="No letters found"
        filters={
          <div className="flex flex-wrap gap-2">
            <div className="w-48">
              <Select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value as "all" | LetterCategoryCode)}>
                <option value="all">All categories</option>
                {letterCategories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.numericCode}) – {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-40">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | LetterStatus)}>
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="approved">Approved</option>
                <option value="issued">Issued</option>
                <option value="archived">Archived</option>
                <option value="void">Void</option>
              </Select>
            </div>
          </div>
        }
        rowActions={(l) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${l.subject}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => router.push(`/portal/letters/${l.id}`)}>
                <Eye /> Open & PDF preview
              </DropdownMenuItem>
              {!l.issuedNumber && (
                <DropdownMenuItem
                  onClick={() => {
                    setEditing(l);
                    setFormOpen(true);
                  }}
                >
                  <Pencil /> Edit draft
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {!l.issuedNumber && (
                <DropdownMenuItem destructive onClick={() => setDeleting(l)}>
                  <Trash2 /> Delete draft
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? "Edit draft letter" : "Create draft letter"}
          description="Letter numbers are assigned only when the letter is issued, never while in draft."
          size="lg"
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="lt-cat" required>
                  <Select id="lt-cat" {...register("categoryCode")}>
                    {letterCategories.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} / {c.numericCode} — {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Direction" htmlFor="lt-dir" required>
                  <Select id="lt-dir" {...register("direction")}>
                    <option value="outgoing">Outgoing</option>
                    <option value="incoming">Incoming</option>
                  </Select>
                </Field>
                <Field label="Recipient" htmlFor="lt-rec" required error={errors.recipient?.message}>
                  <Input id="lt-rec" invalid={!!errors.recipient} {...register("recipient")} />
                </Field>
                <Field label="Sender" htmlFor="lt-snd" required error={errors.sender?.message}>
                  <Input id="lt-snd" invalid={!!errors.sender} {...register("sender")} />
                </Field>
              </div>
              <Field label="Subject" htmlFor="lt-sub" required error={errors.subject?.message}>
                <Input id="lt-sub" invalid={!!errors.subject} {...register("subject")} />
              </Field>
              <Field label="Body" htmlFor="lt-body" required error={errors.body?.message}>
                <Textarea id="lt-body" className="min-h-32" invalid={!!errors.body} {...register("body")} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {editing ? "Save draft" : "Create draft"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete draft letter?"
        description={deleting ? `Delete draft "${deleting.subject}"? Issued letters cannot be deleted and must be voided instead.` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setLetters((prev) => prev.filter((l) => l.id !== deleting.id));
          toast.success("Draft deleted");
        }}
      />
    </div>
  );
}
