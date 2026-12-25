"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Eye, Settings2, UserCheck, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/panels";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PermissionRestricted } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { applicantsStore, recruitmentConfigStore } from "@/data/mock/admin-stores";
import { divisionsStore } from "@/data/mock/rms-stores";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";
import type { RecruitmentApplicant, RecruitmentStage } from "@/types";
import { computeApplicantEvaluation } from "../service";

const stages: RecruitmentStage[] = ["registered", "interview", "trial", "exam", "decision", "accepted", "rejected", "withdrawn"];

export function RecruitmentDirectory() {
  const router = useRouter();
  const { role, period } = useMockSession();
  const [applicants] = applicantsStore.useStore();
  const [config, setConfig] = recruitmentConfigStore.useStore();
  const [divisions] = divisionsStore.useStore();

  const [divFilter, setDivFilter] = React.useState("all");
  const [stageFilter, setStageFilter] = React.useState<"all" | RecruitmentStage>("all");

  if (!can(role, "recruitment.read")) {
    return (
      <>
        <PageHeader title="Recruitment" />
        <PermissionRestricted />
      </>
    );
  }

  const filtered = applicants.filter((a) => {
    if (divFilter !== "all" && a.preferredDivisionName !== divFilter) return false;
    if (stageFilter !== "all" && a.stage !== stageFilter) return false;
    return true;
  });

  const columns: Column<RecruitmentApplicant>[] = [
    {
      key: "fullName",
      header: "Applicant",
      accessor: (a) => a.fullName,
      sortable: true,
      cell: (a) => (
        <div>
          <p className="font-bold text-ink">{a.fullName}</p>
          <p className="font-mono text-[11px] text-muted">
            {a.nim} · {a.studyProgram}
          </p>
        </div>
      ),
    },
    { key: "division", header: "Preferred division", accessor: (a) => a.preferredDivisionName, sortable: true, cell: (a) => <Badge tone="neutral">{a.preferredDivisionName}</Badge> },
    { key: "stage", header: "Stage", accessor: (a) => a.stage, sortable: true, cell: (a) => <StatusBadge status={a.stage} /> },
    {
      key: "interview",
      header: "Interview (20%)",
      accessor: (a) => computeApplicantEvaluation(a, config).interviewWeighted ?? -1,
      sortable: true,
      numeric: true,
      cell: (a) => {
        const ev = computeApplicantEvaluation(a, config);
        return ev.interviewWeighted !== null ? <span className="tabular font-semibold">{ev.interviewWeighted} pts</span> : <span className="text-xs text-muted">Pending</span>;
      },
    },
    {
      key: "bonus",
      header: "Bonus",
      accessor: (a) => computeApplicantEvaluation(a, config).bonusTotal,
      sortable: true,
      numeric: true,
      cell: (a) => {
        const b = computeApplicantEvaluation(a, config).bonusTotal;
        return b > 0 ? <Badge tone="ok">+{b}</Badge> : <span className="text-xs text-muted">0</span>;
      },
    },
    {
      key: "final",
      header: "Evaluation",
      accessor: (a) => computeApplicantEvaluation(a, config).finalScore ?? -1,
      sortable: true,
      numeric: true,
      cell: (a) => {
        const ev = computeApplicantEvaluation(a, config);
        return ev.finalScore !== null ? <span className="tabular font-bold">{ev.finalScore}</span> : <span className="text-xs text-muted">Incomplete</span>;
      },
    },
  ];

  function updateWeight(field: "trialAttendanceWeight" | "trialAssignmentWeight" | "trialActivenessWeight" | "examWeight", raw: string) {
    const val = raw.trim() === "" ? null : Number(raw);
    setConfig((prev) => ({ ...prev, [field]: Number.isNaN(val) ? null : val }));
  }

  function updatePassingGrade(divName: string, raw: string) {
    const val = raw.trim() === "" ? null : Number(raw);
    setConfig((prev) => ({
      ...prev,
      passingGradesByDivision: { ...prev.passingGradesByDivision, [divName]: Number.isNaN(val) ? null : val },
    }));
  }

  const weightSum =
    config.interviewWeight +
    (config.trialAttendanceWeight ?? 0) +
    (config.trialAssignmentWeight ?? 0) +
    (config.trialActivenessWeight ?? 0) +
    (config.examWeight ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Talent · Period ${period.name}`}
        title="Recruitment management"
        description="Registration → Interview → Trial Period → Exam/Evaluation → Final Decision → Official Membership."
      />

      <Alert tone="info" title="Applicants are not active members">
        Applicants remain outside the member directory until an official acceptance decision is recorded and transferred.
      </Alert>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total applicants" value={applicants.length} caption="Batch 2027 (sample)" icon={Users} />
        <StatCard label="In interview / trial" value={applicants.filter((a) => a.stage === "interview" || a.stage === "trial").length} caption="active stages" icon={ClipboardList} />
        <StatCard label="Pending decision" value={applicants.filter((a) => a.stage === "decision" || a.stage === "exam").length} caption="ready for review" icon={UserPlus} />
        <StatCard label="Accepted" value={applicants.filter((a) => a.stage === "accepted").length} caption="officially accepted" icon={UserCheck} />
      </div>

      <Tabs defaultValue="applicants">
        <TabsList>
          <TabsTrigger value="applicants">Applicants ({applicants.length})</TabsTrigger>
          <TabsTrigger value="config">Scoring & passing grades</TabsTrigger>
        </TabsList>

        <TabsContent value="applicants">
          <DataTable
            caption="Recruitment applicants"
            data={filtered}
            columns={columns}
            getRowId={(a) => a.id}
            searchPlaceholder="Search applicant name, NIM, division…"
            onRowClick={(a) => router.push(`/portal/recruitment/${a.id}`)}
            emptyTitle="No applicants match your filters"
            filters={
              <div className="flex flex-wrap gap-2">
                <div className="w-40">
                  <Select aria-label="Filter by division" value={divFilter} onChange={(e) => setDivFilter(e.target.value)}>
                    <option value="all">All divisions</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-40">
                  <Select aria-label="Filter by stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value as "all" | RecruitmentStage)}>
                    <option value="all">All stages</option>
                    {stages.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            }
            rowActions={(a) => (
              <Button size="sm" variant="outline" onClick={() => router.push(`/portal/recruitment/${a.id}`)}>
                <Eye /> Evaluate
              </Button>
            )}
          />
        </TabsContent>

        <TabsContent value="config" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Evaluation weights (%)"
              description="Interview is confirmed at 20%. Remaining weights are configurable and must total 100%."
            >
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Interview (confirmed)" htmlFor="w-int">
                    <Input id="w-int" type="number" value={config.interviewWeight} disabled />
                  </Field>
                  <Field label="Trial attendance (%)" htmlFor="w-att">
                    <Input
                      id="w-att"
                      type="number"
                      placeholder="Not set"
                      value={config.trialAttendanceWeight ?? ""}
                      onChange={(e) => updateWeight("trialAttendanceWeight", e.target.value)}
                    />
                  </Field>
                  <Field label="Trial assignments (%)" htmlFor="w-ass">
                    <Input
                      id="w-ass"
                      type="number"
                      placeholder="Not set"
                      value={config.trialAssignmentWeight ?? ""}
                      onChange={(e) => updateWeight("trialAssignmentWeight", e.target.value)}
                    />
                  </Field>
                  <Field label="Trial activeness (%)" htmlFor="w-act">
                    <Input
                      id="w-act"
                      type="number"
                      placeholder="Not set"
                      value={config.trialActivenessWeight ?? ""}
                      onChange={(e) => updateWeight("trialActivenessWeight", e.target.value)}
                    />
                  </Field>
                  <Field label="Exam (%)" htmlFor="w-exm">
                    <Input
                      id="w-exm"
                      type="number"
                      placeholder="Not set"
                      value={config.examWeight ?? ""}
                      onChange={(e) => updateWeight("examWeight", e.target.value)}
                    />
                  </Field>
                  <Field label="Bonus points / qualifying activity" htmlFor="w-bon">
                    <Input
                      id="w-bon"
                      type="number"
                      value={config.bonusPointsPerActivity}
                      onChange={(e) => setConfig((prev) => ({ ...prev, bonusPointsPerActivity: Number(e.target.value) || 0 }))}
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between rounded-md border border-line bg-canvas px-3 py-2 text-xs">
                  <span className="font-semibold">Total weight: {weightSum}%</span>
                  {Math.abs(weightSum - 100) < 0.01 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-ok-700">
                      <CheckCircle2 className="size-3.5" /> Valid (100%)
                    </span>
                  ) : (
                    <span className="font-semibold text-warn-700">Configure remaining {100 - weightSum}% to compute final scores</span>
                  )}
                </div>
              </div>
            </Panel>

            <Panel
              title="Passing grades by division"
              description="Each division sets its own passing grade based on recruitment needs."
            >
              <div className="space-y-3">
                {divisions.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-4">
                    <label htmlFor={`pg-${d.id}`} className="text-[13px] font-bold">
                      {d.name} ({d.code})
                    </label>
                    <div className="w-32">
                      <Input
                        id={`pg-${d.id}`}
                        type="number"
                        placeholder="Not set"
                        value={config.passingGradesByDivision[d.name] ?? ""}
                        onChange={(e) => updatePassingGrade(d.name, e.target.value)}
                      />
                    </div>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toast.success("Scoring configuration saved (mock store)")}
                >
                  <Settings2 /> Save configuration
                </Button>
              </div>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
