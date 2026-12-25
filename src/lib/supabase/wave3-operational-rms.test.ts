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
  fetchAttendanceDirectory,
  fetchEventsDirectory,
  fetchTasksDirectory,
} from "./repositories/operational-rms";

describe("Phase 4C Wave 3 — Operational RMS Supabase Repositories", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces server-only and authenticated client (zero admin.ts or mock stores)", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/supabase/repositories/operational-rms.ts"),
      "utf-8"
    );
    expect(src).toContain('import "server-only";');
    expect(src).toContain("createSupabaseServerClient");
    expect(src).not.toContain("@/lib/supabase/admin");
    expect(src).not.toContain("@/data/mock");
  });

  it("returns forbidden for all 3 repositories when checkServerPermission returns false", async () => {
    mockCheckPermission.mockResolvedValue(false);
    expect(await fetchEventsDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchAttendanceDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchTasksDirectory({})).toEqual({ status: "forbidden" });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("handles empty results and sanitizes database errors", async () => {
    mockCheckPermission.mockResolvedValue(true);
    mockFrom.mockReturnValueOnce({
      select: () => ({ order: async () => ({ data: [], error: null }) }),
    });
    expect(await fetchEventsDirectory({})).toEqual({
      status: "ok",
      data: { items: [], total: 0, page: 1, pageSize: 20 },
    });

    mockFrom.mockReturnValueOnce({
      select: () => ({ order: async () => ({ data: null, error: { message: "raw sql error" } }) }),
    });
    const errRes = await fetchAttendanceDirectory({});
    expect(errRes.status).toBe("error");
    if (errRes.status === "error") {
      expect(errRes.message).not.toContain("raw sql error");
    }
  });

  it("filters and paginates events, attendance, and tasks accurately", async () => {
    mockCheckPermission.mockResolvedValue(true);

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: async () => ({
          data: [
            { id: "e1", slug: "ws-1", title: "CAD Workshop", description: "", type: "Workshop", status: "planned", starts_at: "2027-02-01T10:00:00Z", ends_at: null, location: "Lab A", is_online: false, is_public: true, divisions: { name: "Mechanical" }, organization_periods: { name: "2027" } },
            { id: "e2", slug: "mt-1", title: "Weekly Sync", description: "", type: "Internal", status: "planned", starts_at: "2027-02-02T10:00:00Z", ends_at: null, location: "Zoom", is_online: true, is_public: false, divisions: null, organization_periods: { name: "2027" } },
          ],
          error: null,
        }),
      }),
    });
    const evRes = await fetchEventsDirectory({ q: "cad", type: "workshop" });
    expect(evRes.status).toBe("ok");
    if (evRes.status === "ok") {
      expect(evRes.data.total).toBe(1);
      expect(evRes.data.items[0]?.title).toBe("CAD Workshop");
    }

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: async () => ({
          data: [
            { id: "t1", title: "Design PCB", description: "Rev 1", status: "in_progress", priority: "high", due_at: "2027-03-01T00:00:00Z", programs: { name: "KRI 2027", organization_periods: { name: "2027" } }, divisions: { name: "Electrical" }, members: { profiles: { full_name: "Budi" } } },
          ],
          error: null,
        }),
      }),
    });
    const taskRes = await fetchTasksDirectory({ q: "pcb" });
    expect(taskRes.status).toBe("ok");
    if (taskRes.status === "ok") {
      expect(taskRes.data.total).toBe(1);
      expect(taskRes.data.items[0]?.assignee_name).toBe("Budi");
    }
  });
});
