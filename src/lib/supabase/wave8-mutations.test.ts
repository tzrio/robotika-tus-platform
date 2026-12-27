import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

const borrowRpcMock = vi.fn();
const returnRpcMock = vi.fn();
vi.mock("@/lib/supabase/repositories/administration-rms", () => ({
  borrowInventoryItemViaRpc: (...args: unknown[]) => borrowRpcMock(...args),
  returnInventoryItemViaRpc: (...args: unknown[]) => returnRpcMock(...args),
}));

import { borrowInventoryAction, returnInventoryAction } from "@/app/portal/inventory/actions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("Phase 4C Wave 8 — Authorized Inventory Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies borrowInventoryAction when server permission is forbidden", async () => {
    borrowRpcMock.mockResolvedValue({ status: "forbidden" });
    const fd = new FormData();
    fd.set("itemId", VALID_UUID);
    fd.set("borrowerMemberId", VALID_UUID_2);
    fd.set("quantity", "1");
    fd.set("purpose", "Competition");
    fd.set("dueAt", "2027-01-10T10:00:00Z");

    const res = await borrowInventoryAction({ status: "idle", message: "" }, fd);
    expect(res.status).toBe("error");
    expect(res.message).toContain("inventory.update");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("revalidates /portal/inventory on successful borrow and return RPC calls", async () => {
    borrowRpcMock.mockResolvedValue({ status: "ok", data: { loanId: VALID_UUID } });
    const borrowFd = new FormData();
    borrowFd.set("itemId", VALID_UUID);
    borrowFd.set("borrowerMemberId", VALID_UUID_2);
    borrowFd.set("quantity", "2");
    borrowFd.set("purpose", "Lab");
    borrowFd.set("dueAt", "2027-01-10T10:00:00Z");

    const borrowRes = await borrowInventoryAction({ status: "idle", message: "" }, borrowFd);
    expect(borrowRes.status).toBe("ok");
    expect(revalidatePathMock).toHaveBeenCalledWith("/portal/inventory");

    returnRpcMock.mockResolvedValue({ status: "ok", data: { loanId: VALID_UUID, status: "returned" } });
    const returnFd = new FormData();
    returnFd.set("loanId", VALID_UUID);
    returnFd.set("conditionOnReturn", "available");

    const returnRes = await returnInventoryAction({ status: "idle", message: "" }, returnFd);
    expect(returnRes.status).toBe("ok");
    expect(revalidatePathMock).toHaveBeenCalledTimes(2);
  });

  it("enforces Server Action isolation (no service_role, uses official RPC wrappers)", () => {
    const actionSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/portal/inventory/actions.ts"),
      "utf8"
    );
    expect(actionSrc).toContain('"use server"');
    expect(actionSrc).not.toContain("supabase/admin");
    expect(actionSrc).not.toContain("SUPABASE_SECRET_KEY");
    expect(actionSrc).toContain("borrowInventoryItemViaRpc");
    expect(actionSrc).toContain("returnInventoryItemViaRpc");
  });
});
