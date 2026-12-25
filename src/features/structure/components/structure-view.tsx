"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, GitFork, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { periodsStore, structureStore } from "@/data/mock/phase3-stores";
import { divisionsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { makeId } from "@/lib/utils";
import type { Division, Member, OrgPosition } from "@/types";
import { positionSchema, type PositionFormValues } from "../schemas";
import { buildPositionTree, canDeletePosition, type PositionNode } from "../service";

function TreeNode({
  node,
  depth,
  members,
  divisions,
  onEdit,
  onDelete,
}: {
  node: PositionNode;
  depth: number;
  members: Member[];
  divisions: Division[];
  onEdit: (p: OrgPosition) => void;
  onDelete: (p: OrgPosition) => void;
}) {
  const member = members.find((m) => m.id === node.memberId);
  const division = divisions.find((d) => d.id === node.divisionId);

  return (
    <div className={depth > 0 ? "ml-4 border-l border-line pl-4 sm:ml-6 sm:pl-5" : ""}>
      <div className="mb-2.5 flex flex-col gap-2 rounded-md border border-line bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label-mono text-signal-600">{node.code}</span>
            <p className="font-display text-sm font-extrabold">{node.title}</p>
            {division && <Badge tone="neutral">{division.name}</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            {member ? (
              <>
                <Link href={`/portal/members/${member.id}`} className="font-semibold text-ink hover:text-signal-600">
                  {member.fullName}
                </Link>
                <span>· {member.nim}</span>
                <StatusBadge status={member.status} />
              </>
            ) : (
              <span>Unassigned</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${node.title}`} onClick={() => onEdit(node)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${node.title}`} onClick={() => onDelete(node)}>
            <Trash2 />
          </Button>
        </div>
      </div>

      {node.children.map((child) => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          members={members}
          divisions={divisions}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

export function StructureView() {
  const { role, period } = useMockSession();
  const [periods] = periodsStore.useStore();
  const [positions, setPositions] = structureStore.useStore();
  const [members] = membersStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [selectedPeriodId, setSelectedPeriodId] = React.useState(period.id);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OrgPosition | null>(null);
  const [deleting, setDeleting] = React.useState<OrgPosition | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PositionFormValues>({
    resolver: zodResolver(positionSchema) as never,
    defaultValues: { title: "", code: "", parentPositionId: "", divisionId: "", memberId: "", sortOrder: 1 },
  });

  React.useEffect(() => {
    if (formOpen) {
      reset(
        editing
          ? {
              title: editing.title,
              code: editing.code,
              parentPositionId: editing.parentPositionId ?? "",
              divisionId: editing.divisionId ?? "",
              memberId: editing.memberId ?? "",
              sortOrder: editing.sortOrder,
            }
          : {
              title: "",
              code: "",
              parentPositionId: "",
              divisionId: "",
              memberId: "",
              sortOrder: positions.filter((p) => p.periodId === selectedPeriodId).length + 1,
            },
      );
    }
  }, [formOpen, editing, positions, selectedPeriodId, reset]);

  if (!can(role, "structure.read")) {
    return (
      <>
        <PageHeader title="Organizational Structure" />
        <PermissionRestricted />
      </>
    );
  }

  const periodPositions = positions.filter((p) => p.periodId === selectedPeriodId);
  const tree = buildPositionTree(positions, selectedPeriodId);
  const activePeriodObj = periods.find((p) => p.id === selectedPeriodId);

  function onSubmit(values: PositionFormValues) {
    if (editing) {
      setPositions((prev) =>
        prev.map((p) =>
          p.id === editing.id
            ? {
                ...p,
                title: values.title.trim(),
                code: values.code.trim().toUpperCase(),
                parentPositionId: values.parentPositionId || null,
                divisionId: values.divisionId || null,
                memberId: values.memberId || null,
                sortOrder: values.sortOrder,
              }
            : p,
        ),
      );
      toast.success("Position updated");
    } else {
      const created: OrgPosition = {
        id: makeId("pos"),
        periodId: selectedPeriodId,
        title: values.title.trim(),
        code: values.code.trim().toUpperCase(),
        parentPositionId: values.parentPositionId || null,
        divisionId: values.divisionId || null,
        memberId: values.memberId || null,
        sortOrder: values.sortOrder,
      };
      setPositions((prev) => [...prev, created]);
      toast.success("Position added to structure");
    }
    setFormOpen(false);
  }

  function handleDelete(pos: OrgPosition) {
    const check = canDeletePosition(positions, pos.id);
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    setPositions((prev) => prev.filter((p) => p.id !== pos.id));
    toast.success("Position removed");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Organization · Period ${activePeriodObj?.name ?? selectedPeriodId}`}
        title="Organizational structure"
        description="Configurable hierarchy chart, position assignments, and historical management periods."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <Select
                aria-label="Select management period"
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    Period {p.name} ({p.status})
                  </option>
                ))}
              </Select>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> Add position
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Positions" value={periodPositions.length} caption={`in period ${activePeriodObj?.name ?? ""}`} icon={GitFork} />
        <StatCard
          label="Assigned"
          value={periodPositions.filter((p) => p.memberId).length}
          caption="linked to Members"
          icon={Users}
        />
        <StatCard label="Divisions" value={divisions.length} caption="from Division Management" icon={Building2} />
      </div>

      <Panel
        title={`Organizational chart — Period ${activePeriodObj?.name ?? ""}`}
        description="Hierarchy built from parent-child position relations. Historical periods remain preserved."
      >
        {tree.length === 0 ? (
          <EmptyState
            compact
            title="No positions recorded for this period"
            description="Add a root position (e.g. Ketua) to start building the structure."
          />
        ) : (
          <div>
            {tree.map((root) => (
              <TreeNode
                key={root.id}
                node={root}
                depth={0}
                members={members}
                divisions={divisions}
                onEdit={(p) => {
                  setEditing(p);
                  setFormOpen(true);
                }}
                onDelete={(p) => setDeleting(p)}
              />
            ))}
          </div>
        )}
      </Panel>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent title={editing ? "Edit position" : "Add position"} size="md">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Position title" htmlFor="pos-title" required error={errors.title?.message}>
                  <Input id="pos-title" invalid={!!errors.title} placeholder="e.g. Koordinator Software" {...register("title")} />
                </Field>
                <Field label="Code" htmlFor="pos-code" required error={errors.code?.message}>
                  <Input id="pos-code" invalid={!!errors.code} placeholder="e.g. K-SW" {...register("code")} />
                </Field>
                <Field label="Parent position" htmlFor="pos-parent">
                  <Select id="pos-parent" {...register("parentPositionId")}>
                    <option value="">None (Root level)</option>
                    {periodPositions
                      .filter((p) => p.id !== editing?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.code})
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Division (optional)" htmlFor="pos-div">
                  <Select id="pos-div" {...register("divisionId")}>
                    <option value="">Organization-wide</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Assigned member" htmlFor="pos-mem">
                  <Select id="pos-mem" {...register("memberId")}>
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.status})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Sort order" htmlFor="pos-order" required error={errors.sortOrder?.message}>
                  <Input id="pos-order" type="number" {...register("sortOrder")} />
                </Field>
              </div>
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {editing ? "Save changes" : "Add position"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete position?"
        description={deleting ? `Remove "${deleting.title}" from Period ${activePeriodObj?.name ?? ""}? Positions with children cannot be deleted.` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleting) handleDelete(deleting);
        }}
      />
    </div>
  );
}
