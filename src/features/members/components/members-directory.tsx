"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Plus, Trash2, UserCheck, UserRound, Users, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { PermissionRestricted } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/form-controls";
import { divisionsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can, roleLabels } from "@/lib/rbac/permissions";
import type { Member, MemberStatus } from "@/types";
import { MemberFormDialog } from "./member-form-dialog";

export function MembersDirectory() {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [members, setMembers] = membersStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [divisionFilter, setDivisionFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | MemberStatus>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Member | null>(null);
  const [deleting, setDeleting] = React.useState<Member | null>(null);

  if (!can(role, "members.read")) {
    return (
      <>
        <PageHeader title="Members" />
        <PermissionRestricted />
      </>
    );
  }

  const filtered = members.filter((m) => {
    if (divisionFilter !== "all" && m.divisionId !== divisionFilter) return false;
    if (statusFilter !== "all" && m.status !== statusFilter) return false;
    return true;
  });

  const activeCount = members.filter((m) => m.status === "active").length;
  const alumniCount = members.filter((m) => m.status === "alumni").length;
  const inactiveCount = members.filter((m) => m.status === "inactive" || m.status === "resigned").length;

  const columns: Column<Member>[] = [
    {
      key: "fullName",
      header: "Member",
      accessor: (m) => m.fullName,
      sortable: true,
      cell: (m) => (
        <div>
          <p className="font-bold text-ink">{m.fullName}</p>
          <p className="font-mono text-[11px] text-muted">
            {m.memberNo} · {m.nim}
          </p>
        </div>
      ),
    },
    {
      key: "division",
      header: "Division",
      accessor: (m) => m.divisionName,
      sortable: true,
      cell: (m) => <Badge tone="neutral">{m.divisionName}</Badge>,
    },
    {
      key: "position",
      header: "Position",
      accessor: (m) => m.position,
      sortable: true,
      cell: (m) => <span className="font-medium">{m.position}</span>,
    },
    {
      key: "accountRole",
      header: "Account role",
      accessor: (m) => roleLabels[m.accountRole],
      sortable: true,
      cell: (m) => <span className="text-xs text-muted">{roleLabels[m.accountRole]}</span>,
    },
    {
      key: "status",
      header: "Status",
      accessor: (m) => m.status,
      sortable: true,
      cell: (m) => <StatusBadge status={m.status} />,
    },
  ];

  function handleSave(member: Member, isEdit: boolean) {
    setMembers((prev) => (isEdit ? prev.map((m) => (m.id === member.id ? member : m)) : [member, ...prev]));
  }

  function handleDelete(member: Member) {
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    toast.success("Member removed", { description: `${member.fullName} (mock state)` });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Organization · Period ${period.name}`}
        title="Member management"
        description="Directory of members, division assignments, organizational positions and account roles."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Add member
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total records" value={members.length} caption="all statuses" icon={Users} />
        <StatCard label="Active members" value={activeCount} caption={`period ${period.name}`} icon={UserCheck} />
        <StatCard label="Alumni" value={alumniCount} caption="previous periods" icon={UserRound} />
        <StatCard label="Inactive / resigned" value={inactiveCount} caption="non-active" icon={UserX} />
      </div>

      <DataTable
        caption="Members directory"
        data={filtered}
        columns={columns}
        getRowId={(m) => m.id}
        searchText={(m) => `${m.fullName} ${m.nim} ${m.memberNo} ${m.divisionName} ${m.position} ${m.email}`}
        searchPlaceholder="Search name, NIM, member no., position…"
        onRowClick={(m) => router.push(`/portal/members/${m.id}`)}
        emptyTitle="No members match the current filters"
        emptyDescription="Try clearing the search or selecting another division/status."
        filters={
          <div className="flex flex-wrap gap-2">
            <div className="w-40">
              <Select aria-label="Filter by division" value={divisionFilter} onChange={(e) => setDivisionFilter(e.target.value)}>
                <option value="all">All divisions</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36">
              <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | MemberStatus)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="alumni">Alumni</option>
                <option value="resigned">Resigned</option>
              </Select>
            </div>
          </div>
        }
        rowActions={(m) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${m.fullName}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => router.push(`/portal/members/${m.id}`)}>
                <UserRound /> View profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setEditing(m);
                  setFormOpen(true);
                }}
              >
                <Pencil /> Edit member
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => setDeleting(m)}>
                <Trash2 /> Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <MemberFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        divisions={divisions}
        periodId={period.id}
        periodName={period.name}
        initial={editing}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove member record?"
        description={
          deleting
            ? `This will remove ${deleting.fullName} (${deleting.memberNo}) from the mock directory. In production, historical members are archived rather than hard-deleted.`
            : ""
        }
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleting) handleDelete(deleting);
        }}
      />
    </div>
  );
}
