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

import { createInventoryItemAction } from "@/app/portal/inventory/actions";
import { PREVIEW_READ_ONLY_ERROR_MESSAGE } from "@/lib/security/preview-guard";

describe("Wave 8 — Inventory Item Creation & Security", () => {
  const idle = { status: "idle" as const, message: "" };
  const sampleUuid = "11111111-1111-4111-8111-111111111111";

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.VERCEL_ENV;
  });

  it("blocks createInventoryItemAction in Preview Read-Only mode without touching DB", async () => {
    process.env.VERCEL_ENV = "preview";
    const res = await createInventoryItemAction(idle, new FormData());
    expect(res).toEqual({ status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE });
    expect(mockCreateSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("denies createInventoryItemAction without inventory.create permission", async () => {
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: sampleUuid });
    mockCheckServerPermission.mockResolvedValueOnce(false);
    const res = await createInventoryItemAction(idle, new FormData());
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/inventory\.create/i);
  });

  it("validates inputs and creates inventory item when authorized", async () => {
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: sampleUuid });
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const insertMock = vi.fn().mockResolvedValueOnce({ error: null });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ insert: insertMock }),
    });

    const fd = new FormData();
    fd.set("code", "LIDAR-01");
    fd.set("name", "RPLIDAR A1");
    fd.set("category", "Sensors");
    fd.set("location", "Lab Rack A");
    fd.set("quantityTotal", "3");

    const res = await createInventoryItemAction(idle, fd);
    expect(res.status).toBe("ok");
    expect(insertMock).toHaveBeenCalledWith({
      code: "LIDAR-01",
      name: "RPLIDAR A1",
      category: "Sensors",
      location: "Lab Rack A",
      quantity_total: 3,
      quantity_available: 3,
      condition: "available",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/portal/inventory");
  });
});
