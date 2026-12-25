import { describe, expect, it } from "vitest";
import { buildPositionTree, canDeletePosition } from "./service";
import { seedPositions } from "@/data/mock/phase3-seed";

describe("structure service", () => {
  it("builds a period-scoped hierarchy tree", () => {
    const tree2027 = buildPositionTree(seedPositions, "p-2027");
    expect(tree2027).toHaveLength(1);
    expect(tree2027[0].code).toBe("KETUA");
    expect(tree2027[0].children.length).toBeGreaterThanOrEqual(3);

    const tree2026 = buildPositionTree(seedPositions, "p-2026");
    expect(tree2026).toHaveLength(1);
    expect(tree2026[0].memberId).toBe("m-011");
  });

  it("blocks deleting a position that has child positions", () => {
    expect(canDeletePosition(seedPositions, "pos-27-ketua").ok).toBe(false);
    expect(canDeletePosition(seedPositions, "pos-27-sw").ok).toBe(true);
  });
});
