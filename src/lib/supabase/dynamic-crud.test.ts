import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRevalidatePath = vi.fn();
const mockGetVerifiedServerSession = vi.fn();
const mockCheckServerPermission = vi.fn();
const mockCreateSupabaseServerClient = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/supabase/auth", () => ({
  getVerifiedServerSession: () => mockGetVerifiedServerSession(),
  checkServerPermission: (perm: string) => mockCheckServerPermission(perm),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => mockCreateSupabaseServerClient(),
}));

import { updateOrganizationPeriodAction } from "@/app/portal/settings/actions";
import { deleteDivisionAction, updateDivisionAction } from "@/app/portal/divisions/actions";
import { deleteOrgPositionAction, updateOrgPositionAction } from "@/app/portal/structure/actions";

describe("Dynamic CRUD — Periods, Divisions, and Organization Structure", () => {
  const idle = { status: "idle" as const, message: "" };
  const uuidA = "11111111-1111-4111-8111-111111111111";
  const uuidB = "22222222-2222-4222-8222-222222222222";
  const uuidC = "33333333-3333-4333-8333-333333333333";

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.VERCEL_ENV;
  });

  it("validates Period update inputs and enforces settings.update permission", async () => {
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(false);
    const denied = await updateOrganizationPeriodAction(idle, new FormData());
    expect(denied.status).toBe("error");
    expect(denied.message).toMatch(/settings\.update/i);

    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const badDates = new FormData();
    badDates.set("periodId", uuidA);
    badDates.set("name", "2027");
    badDates.set("startsOn", "2027-12-31");
    badDates.set("endsOn", "2027-01-01");
    const invalid = await updateOrganizationPeriodAction(idle, badDates);
    expect(invalid.status).toBe("error");
    expect(mockCreateSupabaseServerClient).not.toHaveBeenCalled();

    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const eqMock = vi.fn().mockResolvedValueOnce({ error: null });
    const updateMock = vi.fn().mockReturnValueOnce({ eq: eqMock });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ update: updateMock }),
    });
    const valid = new FormData();
    valid.set("periodId", uuidA);
    valid.set("name", "2027/2028");
    valid.set("startsOn", "2027-01-01");
    valid.set("endsOn", "2027-12-31");
    const ok = await updateOrganizationPeriodAction(idle, valid);
    expect(ok.status).toBe("ok");
    expect(updateMock).toHaveBeenCalledWith({
      name: "2027/2028",
      starts_on: "2027-01-01",
      ends_on: "2027-12-31",
    });
  });

  it("handles Division update and FK-protected delete cleanly", async () => {
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const eqUpd = vi.fn().mockResolvedValueOnce({ error: null });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ update: vi.fn().mockReturnValueOnce({ eq: eqUpd }) }),
    });
    const updFd = new FormData();
    updFd.set("divisionId", uuidA);
    updFd.set("name", "Software");
    updFd.set("isActive", "false");
    const updRes = await updateDivisionAction(idle, updFd);
    expect(updRes.status).toBe("ok");

    // FK constraint 23503 returns clear user-facing message
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const eqDel = vi.fn().mockResolvedValueOnce({ error: { code: "23503" } });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ delete: vi.fn().mockReturnValueOnce({ eq: eqDel }) }),
    });
    const delFd = new FormData();
    delFd.set("divisionId", uuidA);
    const delRes = await deleteDivisionAction(idle, delFd);
    expect(delRes.status).toBe("error");
    expect(delRes.message).toMatch(/referenced by members/i);
  });

  it("rejects multi-level circular hierarchy (A -> B -> C -> A) and handles Position FK delete", async () => {
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);

    // Hierarchy: A (root) <- B (parent A) <- C (parent B); attempting to set A's parent to C
    const fromMock = vi
      .fn()
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          eq: vi.fn().mockReturnValueOnce({
            maybeSingle: vi.fn().mockResolvedValueOnce({
              data: { id: uuidA, period_id: uuidC },
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          eq: vi.fn().mockResolvedValueOnce({
            data: [
              { id: uuidA, parent_position_id: null },
              { id: uuidB, parent_position_id: uuidA },
              { id: uuidC, parent_position_id: uuidB },
            ],
            error: null,
          }),
        }),
      });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({ from: fromMock });

    const circFd = new FormData();
    circFd.set("positionId", uuidA);
    circFd.set("title", "Chairperson");
    circFd.set("parentPositionId", uuidC);
    const circRes = await updateOrgPositionAction(idle, circFd);
    expect(circRes.status).toBe("error");
    expect(circRes.message).toMatch(/Circular hierarchy/i);

    // Position delete with FK 23503
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: uuidA });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const eqDel = vi.fn().mockResolvedValueOnce({ error: { code: "23503" } });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ delete: vi.fn().mockReturnValueOnce({ eq: eqDel }) }),
    });
    const delFd = new FormData();
    delFd.set("positionId", uuidA);
    const delRes = await deleteOrgPositionAction(idle, delFd);
    expect(delRes.status).toBe("error");
    expect(delRes.message).toMatch(/referenced by member assignments/i);
  });
});
