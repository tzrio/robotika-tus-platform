import { describe, expect, it } from "vitest";
import { computeProgramProgress, reviewTaskSubmission, submitTaskWork } from "./service";
import { seedTasks } from "@/data/mock/rms-seed";

describe("tasks service", () => {
  it("transitions task through submission, revision and approval", () => {
    const base = seedTasks[0];
    const submitted = submitTaskWork(base, { content: "Uploaded draft" }, "Fajar");
    expect(submitted.status).toBe("submitted");
    expect(submitted.submissions?.[0].reviewStatus).toBe("pending");

    const revised = reviewTaskSubmission(submitted, "revision_required", "Raka", "Fix README");
    expect(revised.status).toBe("revision_required");
    expect(revised.submissions?.[0].reviewNote).toBe("Fix README");

    const approved = reviewTaskSubmission(revised, "approved", "Raka", "Looks good");
    expect(approved.status).toBe("completed");
  });

  it("computes program progress from its tasks", () => {
    const stats = computeProgramProgress("prog-3", seedTasks);
    expect(stats.total).toBe(1);
    expect(stats.done).toBe(1);
    expect(stats.percent).toBe(100);
  });
});
