import { describe, expect, it } from "vitest";
import { computeApplicantEvaluation } from "./service";
import { seedApplicants, seedRecruitmentConfig } from "@/data/mock/admin-seed";

describe("recruitment evaluation service", () => {
  it("computes 20% interview contribution and refuses to invent final score when weights are unset", () => {
    const app = seedApplicants[0]; // interviewScores [5,4,4,5] = 18/20 = 90% -> 18 pts at 20%
    const res = computeApplicantEvaluation(app, seedRecruitmentConfig);
    expect(res.interviewRawSum).toBe(18);
    expect(res.interviewWeighted).toBe(18);
    expect(res.bonusTotal).toBe(15);
    expect(res.weightsComplete).toBe(false);
    expect(res.finalScore).toBeNull();
  });

  it("computes final score and division passing grade once weights and passing grade are configured", () => {
    const app = seedApplicants[0];
    const configured = {
      ...seedRecruitmentConfig,
      trialAttendanceWeight: 20,
      trialAssignmentWeight: 20,
      trialActivenessWeight: 10,
      examWeight: 30,
      passingGradesByDivision: { ...seedRecruitmentConfig.passingGradesByDivision, Software: 80 },
    };
    const res = computeApplicantEvaluation(app, configured);
    expect(res.weightsComplete).toBe(true);
    expect(res.finalScore).toBeGreaterThan(80);
    expect(res.meetsPassingGrade).toBe(true);
  });
});
