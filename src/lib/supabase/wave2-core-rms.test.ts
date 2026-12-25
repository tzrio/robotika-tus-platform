import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockCheckPermission = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => mockCheckPermission(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));

import {
  fetchDivisionsWithCounts,
  fetchMembersDirectory,
  fetchOrganizationPeriods,
  fetchOrgStructure,
} from "./repositories/core-rms";

describe("Phase 4C Wave 2 — Core RMS Supabase Repositories", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces server-only and authenticated client (never admin.ts or mock stores)", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/supabase/repositories/core-rms.ts"),
      "utf-8"
    );
    expect(src).toContain('import "server-only";');
    expect(src).toContain("createSupabaseServerClient");
    expect(src).not.toContain("@/lib/supabase/admin");
    expect(src).not.toContain("@/data/mock");
  });

  it("returns forbidden for all 4 repositories when checkServerPermission returns false", async () => {
    mockCheckPermission.mockResolvedValue(false);
    expect(await fetchOrganizationPeriods()).toEqual({ status: "forbidden" });
    expect(await fetchDivisionsWithCounts()).toEqual({ status: "forbidden" });
    expect(await fetchMembersDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchOrgStructure()).toEqual({ status: "forbidden" });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("handles empty results and database errors safely in fetchOrganizationPeriods", async () => {
    mockCheckPermission.mockResolvedValue(true);

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: () => ({
          order: async () => ({ data: [], error: null }),
        }),
      }),
    });
    expect(await fetchOrganizationPeriods()).toEqual({ status: "ok", data: [] });

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: () => ({
          order: async () => ({ data: null, error: { message: "internal pg detail" } }),
        }),
      }),
    });
    const errRes = await fetchOrganizationPeriods();
    expect(errRes.status).toBe("error");
    if (errRes.status === "error") {
      expect(errRes.message).not.toContain("internal pg detail");
    }
  });

  it("deduplicates active member counts per division in fetchDivisionsWithCounts", async () => {
    mockCheckPermission.mockResolvedValue(true);
    mockFrom.mockImplementation((table: string) => {
      if (table === "divisions") {
        return {
          select: () => ({
            order: () => ({
              order: async () => ({
                data: [{ id: "d1", slug: "sw", code: "SW", name: "Software", tagline: "", description: "", is_active: true, sort_order: 1 }],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "organization_periods") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "p1" }, error: null }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: async () => ({
              data: [
                { division_id: "d1", member_id: "m1" },
                { division_id: "d1", member_id: "m1" }, // duplicate position in same div
                { division_id: "d1", member_id: "m2" },
              ],
              error: null,
            }),
          }),
        }),
      };
    });

    const res = await fetchDivisionsWithCounts();
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data[0]?.activeMemberCount).toBe(2);
    }
  });

  it("applies search, division filter, and pagination in fetchMembersDirectory", async () => {
    mockCheckPermission.mockResolvedValue(true);
    mockFrom.mockReturnValue({
      select: () => ({
        order: async () => ({
          data: [
            { id: "m1", member_no: "RTUS-001", status: "active", profiles: { full_name: "Alice", study_program: "TI", intake_year: 2025 }, member_periods: [{ division_id: "d1", status: "active", divisions: { name: "Software" }, organization_periods: { name: "2027", is_current: true } }] },
            { id: "m2", member_no: "RTUS-002", status: "active", profiles: { full_name: "Bob", study_program: "TE", intake_year: 2025 }, member_periods: [{ division_id: "d2", status: "active", divisions: { name: "Electrical" }, organization_periods: { name: "2027", is_current: true } }] },
          ],
          error: null,
        }),
      }),
    });

    const res = await fetchMembersDirectory({ q: "ali", divisionId: "d1", page: 1, pageSize: 10 });
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.total).toBe(1);
      expect(res.data.items[0]?.full_name).toBe("Alice");
    }
  });
});
