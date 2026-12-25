import type { Division, Member } from "@/types";
import type { MemberFormValues } from "./schemas";

let seq = 100;

export function createMemberFromForm(
  values: MemberFormValues,
  divisions: Division[],
  periodId = "p-2027",
  periodName = "2027",
): Member {
  seq += 1;
  const division = divisions.find((d) => d.id === values.divisionId);
  const divisionName = division?.name ?? "Unassigned";
  return {
    id: `m-${Date.now()}-${seq}`,
    memberNo: `RTUS-${periodName}-${String(seq).padStart(3, "0")}`,
    fullName: values.fullName.trim(),
    nim: values.nim.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    studyProgram: values.studyProgram.trim(),
    intakeYear: values.intakeYear,
    accountRole: values.accountRole,
    status: values.status,
    joinedPeriodId: periodId,
    divisionId: values.divisionId,
    divisionName,
    position: values.position.trim(),
    history: [
      {
        periodId,
        periodName,
        divisionId: values.divisionId,
        divisionName,
        position: values.position.trim(),
        status: values.status,
      },
    ],
  };
}

export function updateMemberFromForm(
  existing: Member,
  values: MemberFormValues,
  divisions: Division[],
  periodId = "p-2027",
  periodName = "2027",
): Member {
  const division = divisions.find((d) => d.id === values.divisionId);
  const divisionName = division?.name ?? existing.divisionName;
  const hasCurrent = existing.history.some((h) => h.periodId === periodId);
  const updatedHistory = hasCurrent
    ? existing.history.map((h) =>
        h.periodId === periodId
          ? { ...h, divisionId: values.divisionId, divisionName, position: values.position.trim(), status: values.status }
          : h,
      )
    : [
        {
          periodId,
          periodName,
          divisionId: values.divisionId,
          divisionName,
          position: values.position.trim(),
          status: values.status,
        },
        ...existing.history,
      ];

  return {
    ...existing,
    fullName: values.fullName.trim(),
    nim: values.nim.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    studyProgram: values.studyProgram.trim(),
    intakeYear: values.intakeYear,
    accountRole: values.accountRole,
    status: values.status,
    divisionId: values.divisionId,
    divisionName,
    position: values.position.trim(),
    history: updatedHistory,
  };
}
