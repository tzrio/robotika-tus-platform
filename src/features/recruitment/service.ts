import type { RecruitmentApplicant, RecruitmentScoringConfig } from "@/types";

export interface EvaluationBreakdown {
  /** Raw sum of the 4 interview questions (4–20), or null if incomplete. */
  interviewRawSum: number | null;
  /** Interview normalized to 0–100. */
  interviewPercent: number | null;
  /** Interview weighted contribution (confirmed at 20% when complete). */
  interviewWeighted: number | null;
  /** Sum of additional bonus points (e.g. 15 pts per qualifying meeting activity). */
  bonusTotal: number;
  /** Whether all configurable weights are set and sum to 100%. */
  weightsComplete: boolean;
  /** Final score (weighted components + bonus), or null if weights or scores are incomplete. */
  finalScore: number | null;
  /** Division-specific passing grade (null if not yet configured). */
  passingGrade: number | null;
  /** True/false only when both finalScore and passingGrade exist. */
  meetsPassingGrade: boolean | null;
}

/**
 * Pure evaluation engine for Recruitment.
 * - Interview: 4 questions × (1–5), normalized to 100, weighted by `config.interviewWeight` (20%).
 * - Trial & Exam weights are configurable and NEVER invented if null.
 * - Passing grade is per-division and NEVER hardcoded.
 */
export function computeApplicantEvaluation(
  applicant: RecruitmentApplicant,
  config: RecruitmentScoringConfig,
): EvaluationBreakdown {
  const allInterviewScored = applicant.interviewScores.every((s) => typeof s === "number" && s >= 1 && s <= 5);
  const interviewRawSum = allInterviewScored
    ? (applicant.interviewScores as [number, number, number, number]).reduce((a, b) => a + b, 0)
    : null;
  const interviewPercent = interviewRawSum !== null ? (interviewRawSum / 20) * 100 : null;
  const interviewWeighted = interviewPercent !== null ? Number(((interviewPercent * config.interviewWeight) / 100).toFixed(2)) : null;

  const bonusTotal = applicant.bonusPoints.reduce((sum, b) => sum + b.points, 0);

  const weights = [
    config.interviewWeight,
    config.trialAttendanceWeight,
    config.trialAssignmentWeight,
    config.trialActivenessWeight,
    config.examWeight,
  ];
  const weightsComplete =
    weights.every((w) => typeof w === "number" && w >= 0) &&
    Math.abs((weights as number[]).reduce((a, b) => a + b, 0) - 100) < 0.01;

  let finalScore: number | null = null;
  if (
    weightsComplete &&
    interviewPercent !== null &&
    applicant.trialAttendanceScore !== null &&
    applicant.trialAssignmentScore !== null &&
    applicant.trialActivenessScore !== null &&
    applicant.examScore !== null
  ) {
    const weighted =
      (interviewPercent * config.interviewWeight) / 100 +
      (applicant.trialAttendanceScore * (config.trialAttendanceWeight ?? 0)) / 100 +
      (applicant.trialAssignmentScore * (config.trialAssignmentWeight ?? 0)) / 100 +
      (applicant.trialActivenessScore * (config.trialActivenessWeight ?? 0)) / 100 +
      (applicant.examScore * (config.examWeight ?? 0)) / 100;
    finalScore = Number((weighted + bonusTotal).toFixed(2));
  }

  const passingGrade = config.passingGradesByDivision[applicant.preferredDivisionName] ?? null;
  const meetsPassingGrade = finalScore !== null && passingGrade !== null ? finalScore >= passingGrade : null;

  return {
    interviewRawSum,
    interviewPercent,
    interviewWeighted,
    bonusTotal,
    weightsComplete,
    finalScore,
    passingGrade,
    meetsPassingGrade,
  };
}
