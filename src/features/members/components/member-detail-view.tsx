"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, Pencil, Phone, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Panel } from "@/components/dashboard/panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { divisionsStore, membersStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can, roleLabels } from "@/lib/rbac/permissions";
import { initials } from "@/lib/utils";
import { MemberFormDialog } from "./member-form-dialog";

export function MemberDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [members, setMembers] = membersStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  if (!can(role, "members.read")) {
    return (
      <>
        <PageHeader title="Member profile" />
        <PermissionRestricted />
      </>
    );
  }

  const member = members.find((m) => m.id === id);
  if (!member) {
    return (
      <div className="space-y-4">
        <PageHeader title="Member not found" />
        <EmptyState
          title="Member record not found"
          description="The member may have been removed or the link is invalid."
          action={{ label: "Back to members", href: "/portal/members" }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${member.memberNo} · ${member.divisionName}`}
        title={member.fullName}
        description={`${member.position} · ${member.studyProgram} (${member.intakeYear})`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/members">
                <ArrowLeft /> Back
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 /> Remove
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Profile" className="lg:col-span-1">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-md bg-graphite-900 font-display text-base font-extrabold text-white">
              {initials(member.fullName)}
            </div>
            <div>
              <p className="font-bold">{member.fullName}</p>
              <div className="mt-1">
                <StatusBadge status={member.status} />
              </div>
            </div>
          </div>

          <dl className="mt-5 space-y-3 border-t border-line pt-4 text-[13px]">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">NIM</dt>
              <dd className="font-mono font-semibold">{member.nim}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Study program</dt>
              <dd className="font-semibold">{member.studyProgram}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Intake year</dt>
              <dd className="tabular font-semibold">{member.intakeYear}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <Mail className="size-3.5" /> Email
              </dt>
              <dd className="truncate font-medium">{member.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <Phone className="size-3.5" /> Phone
              </dt>
              <dd className="tabular font-medium">{member.phone}</dd>
            </div>
          </dl>
        </Panel>

        <div className="space-y-4 lg:col-span-2">
          <Panel
            title="Current assignment & access"
            description="Organizational position is period-scoped and separate from the system account role."
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-md border border-line bg-canvas p-3">
                <p className="label-mono text-muted">Division</p>
                <p className="mt-1 font-display text-base font-extrabold">{member.divisionName}</p>
              </div>
              <div className="rounded-md border border-line bg-canvas p-3">
                <p className="label-mono text-muted">Organizational position</p>
                <p className="mt-1 font-display text-base font-extrabold">{member.position}</p>
              </div>
              <div className="rounded-md border border-line bg-canvas p-3">
                <p className="label-mono flex items-center gap-1 text-muted">
                  <Shield className="size-3" /> Account role
                </p>
                <p className="mt-1 font-display text-base font-extrabold">{roleLabels[member.accountRole]}</p>
              </div>
            </div>
          </Panel>

          <Panel title="Membership history" description="Positions held across management periods" flush>
            <ul className="divide-y divide-line">
              {member.history.map((h) => (
                <li key={`${h.periodId}-${h.position}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]">
                  <div>
                    <p className="font-bold">
                      Period {h.periodName} · {h.position}
                    </p>
                    <p className="text-xs text-muted">Division: {h.divisionName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{h.periodName}</Badge>
                    <StatusBadge status={h.status} />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <MemberFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        divisions={divisions}
        periodId={period.id}
        periodName={period.name}
        initial={member}
        onSave={(updated) => setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Remove member record?"
        description={`Remove ${member.fullName} (${member.memberNo}) from the mock directory?`}
        confirmLabel="Remove"
        onConfirm={() => {
          setMembers((prev) => prev.filter((m) => m.id !== member.id));
          toast.success("Member removed");
          router.push("/portal/members");
        }}
      />
    </div>
  );
}
