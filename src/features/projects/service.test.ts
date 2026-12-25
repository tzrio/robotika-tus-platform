import { describe, expect, it } from "vitest";
import { computeProjectProgress } from "./service";
import { seedProjects } from "@/data/mock/phase3-seed";

describe("projects service", () => {
  it("computes average progress across milestones", () => {
    // prj-001 milestones: 100 (completed), 50 (in_progress), 0 (not_started) -> 50%
    expect(computeProjectProgress(seedProjects[0].milestones)).toBe(50);
    expect(computeProjectProgress([])).toBe(0);
  });
});
