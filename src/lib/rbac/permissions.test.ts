import { describe, expect, it } from "vitest";
import { can, permissions, rolePermissions, roleOrder } from "./permissions";

describe("frontend permission map (UI gating only)", () => {
  it("every role has a permission list", () => {
    for (const role of roleOrder) expect(rolePermissions[role]).toBeDefined();
  });

  it("only bendahara and leadership/admin can see finance", () => {
    const withFinance = roleOrder.filter((r) => can(r, "finance.read"));
    expect(withFinance.sort()).toEqual(["bendahara", "ketua", "super_admin", "wakil_ketua"].sort());
  });

  it("applicants cannot access internal modules", () => {
    for (const p of permissions) {
      if (!["dashboard.read", "divisions.read", "events.read", "recruitment.apply"].includes(p)) {
        expect(can("applicant", p)).toBe(false);
      }
    }
  });

  it("only super_admin can open settings", () => {
    expect(roleOrder.filter((r) => can(r, "settings.read"))).toEqual(["super_admin"]);
  });
});
