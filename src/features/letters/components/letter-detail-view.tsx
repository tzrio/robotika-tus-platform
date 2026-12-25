"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileCheck2, Printer, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { letterCategories } from "@/data/mock/admin-seed";
import { letterSequencesStore, lettersStore } from "@/data/mock/admin-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate } from "@/lib/utils";
import type { LetterStatus } from "@/types";
import { DEFAULT_LETTER_FORMAT, issueLetterNumber } from "../service";

export function LetterDetailView({ id }: { id: string }) {
  const { role, persona } = useMockSession();
  const [letters, setLetters] = lettersStore.useStore();
  const [sequences, setSequences] = letterSequencesStore.useStore();

  if (!can(role, "letters.read")) {
    return (
      <>
        <PageHeader title="Letter details" />
        <PermissionRestricted />
      </>
    );
  }

  const letter = letters.find((l) => l.id === id);
  if (!letter) {
    return (
      <div className="space-y-4">
        <PageHeader title="Letter not found" />
        <EmptyState
          title="Letter not found"
          description="This letter does not exist."
          action={{ label: "Back to letters", href: "/portal/letters" }}
        />
      </div>
    );
  }

  const category = letterCategories.find((c) => c.code === letter.categoryCode);

  function updateStatus(nextStatus: LetterStatus) {
    if (!letter) return;
    setLetters((prev) =>
      prev.map((l) =>
        l.id === letter.id
          ? {
              ...l,
              status: nextStatus,
              approvedBy: nextStatus === "approved" ? persona.name : l.approvedBy,
              approvedAt: nextStatus === "approved" ? new Date().toISOString() : l.approvedAt,
            }
          : l,
      ),
    );
    toast.success(`Letter status updated to ${nextStatus.replace("_", " ")}`);
  }

  function handleIssue() {
    if (!letter) return;
    const year = 2027;
    const result = issueLetterNumber(letter, sequences, year, DEFAULT_LETTER_FORMAT);
    setSequences(result.sequences);
    setLetters((prev) => prev.map((l) => (l.id === letter.id ? result.letter : l)));
    toast.success("Letter number issued", { description: result.letter.issuedNumber ?? "" });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${letter.categoryCode} / ${category?.numericCode} · ${category?.name}`}
        title={letter.subject}
        description={letter.issuedNumber ? `Issued number: ${letter.issuedNumber}` : "Draft — number will be assigned upon issuance."}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/portal/letters">
                <ArrowLeft /> Back
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer /> Print / PDF
            </Button>
          </>
        }
      />

      <Alert tone="info" title="Configurable numbering & authentic approvals">
        Current placeholder format: <span className="font-mono font-semibold">{DEFAULT_LETTER_FORMAT}</span> (resets annually per category; issued numbers are never reused). Signatures are never fabricated.
      </Alert>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Workflow & metadata">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={letter.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Signature</dt>
              <dd>
                <StatusBadge status={letter.signatureStatus} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Issued number</dt>
              <dd className="font-mono text-xs font-bold">{letter.issuedNumber ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Created by</dt>
              <dd className="font-semibold">{letter.createdBy}</dd>
            </div>
            {letter.approvedBy && (
              <div className="flex items-center justify-between">
                <dt className="text-muted">Approved by</dt>
                <dd className="font-semibold">{letter.approvedBy}</dd>
              </div>
            )}
          </dl>

          <div className="mt-5 space-y-2 border-t border-line pt-4">
            {letter.status === "draft" && (
              <Button size="sm" className="w-full" onClick={() => updateStatus("pending_approval")}>
                <Send /> Submit for approval
              </Button>
            )}
            {letter.status === "pending_approval" && (
              <div className="flex gap-2">
                <Button size="sm" variant="dark" className="flex-1" onClick={() => updateStatus("approved")}>
                  <CheckCircle2 /> Approve
                </Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => updateStatus("rejected")}>
                  <XCircle /> Reject
                </Button>
              </div>
            )}
            {letter.status === "approved" && !letter.issuedNumber && (
              <Button size="sm" className="w-full" onClick={handleIssue}>
                <FileCheck2 /> Issue unique number
              </Button>
            )}
            {letter.status === "issued" && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => updateStatus("archived")}>
                  Archive
                </Button>
                <Button size="sm" variant="danger" className="flex-1" onClick={() => updateStatus("void")}>
                  Void (keep number)
                </Button>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="PDF Preview" description="Printable organizational letter layout" className="lg:col-span-2">
          <div className="rounded-md border border-line-strong bg-white p-6 text-ink sm:p-8">
            <div className="border-b-2 border-graphite-900 pb-4 text-center">
              <p className="font-display text-base font-extrabold tracking-tight">ROBOTIKA TUS</p>
              <p className="text-xs font-semibold text-muted">TELKOM UNIVERSITY SURABAYA</p>
              <p className="label-mono mt-1 !text-[10px] text-muted">Management Period 2027</p>
            </div>

            <div className="mt-5 space-y-1 text-[13px]">
              <p>
                <span className="inline-block w-24 text-muted">Number</span>:{" "}
                <span className="font-mono font-bold">{letter.issuedNumber ?? "[UNISSUED DRAFT]"}</span>
              </p>
              <p>
                <span className="inline-block w-24 text-muted">Category</span>: {category?.name} ({letter.categoryCode})
              </p>
              <p>
                <span className="inline-block w-24 text-muted">Subject</span>: <span className="font-bold">{letter.subject}</span>
              </p>
              <p>
                <span className="inline-block w-24 text-muted">Date</span>: {formatDate(letter.createdAt)}
              </p>
            </div>

            <div className="mt-6 text-[13px]">
              <p className="font-semibold">To: {letter.recipient}</p>
              <p className="mt-4 whitespace-pre-line leading-relaxed">{letter.body}</p>
            </div>

            <div className="mt-10 flex justify-end">
              <div className="w-56 text-center text-[13px]">
                <p>{letter.sender}</p>
                <div className="my-6 border-b border-dashed border-line-strong py-3 text-xs text-muted">
                  [{letter.signatureStatus === "signed" ? "Signed" : "Signature pending — not fabricated"}]
                </div>
                <p className="text-xs text-muted">Robotika TUS · Telkom University Surabaya</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
