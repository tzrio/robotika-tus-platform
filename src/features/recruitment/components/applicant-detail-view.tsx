"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Award, CheckCircle2, Plus, UserCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { applicantsStore, recruitmentConfigStore } from "@/data/mock/admin-stores";
import { divisionsStore, membersStore } from "@/data/mock/rms-stores";
import { createMemberFromForm } from "@/features/members/service";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import { formatDate, makeId } from "@/lib/utils";
import type { RecruitmentStage } from "@/types";
import { computeApplicantEvaluation } from "../service";

export function ApplicantDetailView({ id }: { id: string }) {
  const { role, persona, period } = useMockSession();
  const [applicants, setApplicants] = applicantsStore.useStore();
  const [config] = recruitmentConfigStore.useStore();
  const [divisions] = divisionsStore.useStore();
  const [, setMembers] = membersStore.useStore();

  const [bonusMeeting, setBonusMeeting] = React.useState("");
  const [bonusNote, setBonusNote] = React.useState("");
  const [transferOpen, setTransferOpen] = React.useState(false);

  if (!can(role, "recruitment.read")) {
    return (
      <>
        <PageHeader title="Applicant profile" />
        <PermissionRestricted />
      </>
    );
  }

  const applicant = applicants.find((a) => a.id === id);
  if (!applicant) {
    return (
      <div className="space-y-4">
        <PageHeader title="Applicant not found" />
        <EmptyState
          title="Applicant not found"
          action={{ label: "Back to recruitment", href: "/portal/recruitment" }}
        />
      </div>
    );
  }

  const evalSummary = computeApplicantEvaluation(applicant, config);

  function updateField(patch: Partial<typeof applicant>) {
    if (!applicant) return;
    setApplicants((prev) => prev.map((a) => (a.id === applicant.id ? { ...a, ...patch } : a)));
  }

  function setInterviewQuestion(idx: 0 | 1 | 2 | 3, raw: string) {
    if (!applicant) return;
    const val = raw === "" ? null : Math.max(1, Math.min(5, Number(raw)));
    const next = [...applicant.interviewScores] as [number | null, number | null, number | null, number | null];
    next[idx] = val;
    updateField({ interviewScores: next });
  }

  function addBonus(e: React.FormEvent) {
    e.preventDefault();
    if (!applicant || bonusMeeting.trim().length < 2) {
      toast.error("Enter the meeting title");
      return;
    }
    const entry = {
      id: makeId("bp"),
      meetingTitle: bonusMeeting.trim(),
      points: config.bonusPointsPerActivity,
      note: bonusNote.trim() || "Qualifying meeting participation",
      awardedAt: new Date().toISOString(),
    };
    updateField({ bonusPoints: [...applicant.bonusPoints, entry] });
    setBonusMeeting("");
    setBonusNote("");
    toast.success(`+${config.bonusPointsPerActivity} bonus points added`);
  }

  function recordDecision(decision: "accepted" | "rejected") {
    updateField({
      stage: decision,
      decision,
      decidedBy: persona.name,
      decidedAt: new Date().toISOString(),
    });
    toast[decision === "accepted" ? "success" : "info"](`Applicant marked as ${decision}`);
  }

  function transferToMember() {
    if (!applicant || applicant.decision !== "accepted" || applicant.transferredToMemberId) return;
    const created = createMemberFromForm(
      {
        fullName: applicant.fullName,
        nim: applicant.nim,
        email: applicant.email,
        phone: applicant.phone,
        studyProgram: applicant.studyProgram,
        intakeYear: applicant.intakeYear,
        divisionId: applicant.preferredDivisionId,
        position: "Anggota",
        accountRole: "anggota",
        status: "active",
      },
      divisions,
      period.id,
      period.name,
    );
    setMembers((prev) => [created, ...prev]);
    updateField({ transferredToMemberId: created.id });
    toast.success("Transferred to active membership", { description: `${created.fullName} added to Members directory` });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${applicant.batchName} · ${applicant.preferredDivisionName}`}
        title={applicant.fullName}
        description={`${applicant.nim} · ${applicant.studyProgram} (${applicant.intakeYear})`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/portal/recruitment">
              <ArrowLeft /> Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Profile & stage">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Stage</dt>
              <dd>
                <StatusBadge status={applicant.stage} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Preferred division</dt>
              <dd className="font-bold">{applicant.preferredDivisionName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Registered</dt>
              <dd className="tabular">{formatDate(applicant.registeredAt)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Email</dt>
              <dd className="truncate">{applicant.email}</dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-line pt-4">
            <Field label="Update recruitment stage" htmlFor="app-stage">
              <Select
                id="app-stage"
                value={applicant.stage}
                onChange={(e) => updateField({ stage: e.target.value as RecruitmentStage })}
              >
                <option value="registered">Registered</option>
                <option value="interview">Interview</option>
                <option value="trial">Trial Period</option>
                <option value="exam">Exam / Evaluation</option>
                <option value="decision">Pending Decision</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="withdrawn">Withdrawn</option>
              </Select>
            </Field>
          </div>
        </Panel>

        <Panel title="Evaluation summary" description="Configurable weights & division passing grade" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-line bg-canvas p-3">
              <p className="label-mono text-muted">Interview ({config.interviewWeight}%)</p>
              <p className="tabular mt-1 font-display text-xl font-extrabold">
                {evalSummary.interviewWeighted !== null ? `${evalSummary.interviewWeighted} pts` : "Pending"}
              </p>
              <p className="text-xs text-muted">
                {evalSummary.interviewRawSum !== null ? `Raw: ${evalSummary.interviewRawSum}/20` : "4 questions (1–5)"}
              </p>
            </div>
            <div className="rounded-md border border-line bg-canvas p-3">
              <p className="label-mono text-muted">Additional points</p>
              <p className="tabular mt-1 font-display text-xl font-extrabold text-ok-700">+{evalSummary.bonusTotal}</p>
              <p className="text-xs text-muted">{applicant.bonusPoints.length} qualifying activities</p>
            </div>
            <div className="rounded-md border border-line bg-canvas p-3">
              <p className="label-mono text-muted">Final score</p>
              <p className="tabular mt-1 font-display text-xl font-extrabold">
                {evalSummary.finalScore !== null ? evalSummary.finalScore : "—"}
              </p>
              <p className="text-xs text-muted">
                {evalSummary.passingGrade !== null
                  ? `Passing grade (${applicant.preferredDivisionName}): ${evalSummary.passingGrade}`
                  : "Passing grade not yet configured"}
              </p>
            </div>
          </div>

          {!evalSummary.weightsComplete && (
            <Alert tone="warn" title="Final weights not yet finalized" className="mt-4">
              Configure Trial & Exam weights in the “Scoring & passing grades” tab to compute a final weighted score.
            </Alert>
          )}

          {/* Final Decision & Official Membership Transfer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div className="text-xs text-muted">
              {applicant.decision ? (
                <span>
                  Decision: <strong className="uppercase text-ink">{applicant.decision}</strong> by {applicant.decidedBy}
                </span>
              ) : (
                <span>No final decision recorded yet.</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {!applicant.transferredToMemberId && (
                <>
                  <Button size="sm" variant="dark" onClick={() => recordDecision("accepted")}>
                    <CheckCircle2 /> Accept
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => recordDecision("rejected")}>
                    <XCircle /> Reject
                  </Button>
                </>
              )}
              {applicant.decision === "accepted" && !applicant.transferredToMemberId && (
                <Button size="sm" onClick={() => setTransferOpen(true)}>
                  <UserCheck /> Transfer to active membership
                </Button>
              )}
              {applicant.transferredToMemberId && (
                <Badge tone="ok">Transferred to Members directory</Badge>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Interview Evaluation */}
        <Panel title="Interview evaluation" description="4 questions, scored 1–5 each (contributes 20%)">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([0, 1, 2, 3] as const).map((idx) => (
              <Field key={idx} label={`Question ${idx + 1}`} htmlFor={`iq-${idx}`}>
                <Select
                  id={`iq-${idx}`}
                  value={applicant.interviewScores[idx] ?? ""}
                  onChange={(e) => setInterviewQuestion(idx, e.target.value)}
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
          </div>
        </Panel>

        {/* Trial Period & Exam */}
        <Panel title="Trial period & exam" description="Absence reduces relevant evaluation points; online attendance is a special exception.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Trial attendance (0–100)" htmlFor="tr-att">
              <Input
                id="tr-att"
                type="number"
                value={applicant.trialAttendanceScore ?? ""}
                onChange={(e) => updateField({ trialAttendanceScore: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </Field>
            <Field label="Trial assignments (0–100)" htmlFor="tr-ass">
              <Input
                id="tr-ass"
                type="number"
                value={applicant.trialAssignmentScore ?? ""}
                onChange={(e) => updateField({ trialAssignmentScore: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </Field>
            <Field label="Trial activeness (0–100)" htmlFor="tr-act">
              <Input
                id="tr-act"
                type="number"
                value={applicant.trialActivenessScore ?? ""}
                onChange={(e) => updateField({ trialActivenessScore: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </Field>
            <Field label="Exam score (0–100)" htmlFor="tr-exm">
              <Input
                id="tr-exm"
                type="number"
                value={applicant.examScore ?? ""}
                onChange={(e) => updateField({ examScore: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted">
            Absences recorded: <strong>{applicant.trialAbsenceCount}</strong> · Online exceptions:{" "}
            <strong>{applicant.trialOnlineExceptionCount}</strong>
          </p>
        </Panel>
      </div>

      {/* Additional Points */}
      <Panel title="Additional points" description={`Qualifying meeting participation awards +${config.bonusPointsPerActivity} pts.`}>
        <form onSubmit={addBonus} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input placeholder="Meeting title (e.g. Trial Session 3)" value={bonusMeeting} onChange={(e) => setBonusMeeting(e.target.value)} />
          <Input placeholder="Activity note" value={bonusNote} onChange={(e) => setBonusNote(e.target.value)} />
          <Button type="submit" size="sm">
            <Plus /> Award +{config.bonusPointsPerActivity} pts
          </Button>
        </form>
        {applicant.bonusPoints.length === 0 ? (
          <p className="text-xs text-muted">No additional points awarded yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line">
            {applicant.bonusPoints.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                <div className="flex items-center gap-2">
                  <Award className="size-4 text-ok-700" />
                  <div>
                    <p className="font-bold">{b.meetingTitle}</p>
                    <p className="text-xs text-muted">{b.note}</p>
                  </div>
                </div>
                <Badge tone="ok">+{b.points} pts</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        destructive={false}
        title="Transfer to official membership?"
        description={`Create an active Member record for ${applicant.fullName} in ${applicant.preferredDivisionName} for Period ${period.name}? Their recruitment history will be preserved.`}
        confirmLabel="Transfer to Members"
        onConfirm={transferToMember}
      />
    </div>
  );
}
