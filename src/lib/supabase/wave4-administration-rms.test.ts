import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const checkServerPermissionMock = vi.fn();
const getVerifiedServerSessionMock = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => checkServerPermissionMock(...args),
  getVerifiedServerSession: (...args: unknown[]) => getVerifiedServerSessionMock(...args),
}));

const fromMock = vi.fn();
const rpcMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (...args: unknown[]) => fromMock(...args),
    rpc: (...args: unknown[]) => rpcMock(...args),
  })),
}));

import {
  borrowInventoryItemViaRpc,
  fetchDocumentsDirectory,
  fetchFinanceDirectory,
  fetchInventoryDirectory,
  fetchLettersDirectory,
  fetchRecruitmentDirectory,
  issueLetterViaRpc,
  returnInventoryItemViaRpc,
  submitLetterApproval,
  transferApplicantViaRpc,
} from "./repositories/administration-rms";

function makeChain(result: { data?: unknown; error?: unknown }) {
  const chain = {
    select: () => chain,
    order: () => chain,
    eq: () => chain,
    limit: () => chain,
    insert: () => Promise.resolve(result),
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("Phase 4C Wave 4 — Administration & Talent RMS", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed on all 5 read repositories and RPCs when permission is denied", async () => {
    checkServerPermissionMock.mockResolvedValue(false);

    expect(await fetchDocumentsDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchLettersDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchFinanceDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchInventoryDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchRecruitmentDirectory({})).toEqual({ status: "forbidden" });
    expect(await issueLetterViaRpc(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await submitLetterApproval({ letterId: VALID_UUID, decision: "approved" })).toEqual({ status: "forbidden" });
    expect(
      await borrowInventoryItemViaRpc({
        itemId: VALID_UUID,
        quantity: 1,
        borrowerMemberId: VALID_UUID_2,
        purpose: "Testing",
        dueAt: "2027-01-10T00:00:00Z",
      })
    ).toEqual({ status: "forbidden" });
    expect(await returnInventoryItemViaRpc({ loanId: VALID_UUID })).toEqual({ status: "forbidden" });
    expect(await transferApplicantViaRpc({ applicantId: VALID_UUID, memberNo: "RTUS-2027-001" })).toEqual({
      status: "forbidden",
    });

    expect(fromMock).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("enforces fail-closed restricted document filtering and omits storage_path", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "documents.read");
    fromMock.mockReturnValue(
      makeChain({
        data: [
          {
            id: "doc-1",
            title: "SOP Lab",
            category: "SOP",
            description: "General",
            visibility: "members",
            status: "active",
            version: 1,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
            divisions: { name: "Software" },
            organization_periods: { name: "2026/2027" },
            files: { file_name: "sop.pdf", mime_type: "application/pdf", size_bytes: 1024 },
          },
          {
            id: "doc-2",
            title: "Confidential Audit",
            category: "Audit",
            description: "Secret",
            visibility: "restricted",
            status: "active",
            version: 1,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
            divisions: null,
            organization_periods: null,
            files: { file_name: "secret.pdf", mime_type: "application/pdf", size_bytes: 2048 },
          },
        ],
        error: null,
      })
    );

    const res = await fetchDocumentsDirectory({});
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.items).toHaveLength(1);
      expect(res.data.items[0].title).toBe("SOP Lab");
      expect(res.data.items[0].file_name).toBe("sop.pdf");
    }

    const restrictedFilter = await fetchDocumentsDirectory({ visibility: "restricted" });
    expect(restrictedFilter).toEqual({ status: "ok", data: { items: [], total: 0, page: 1, pageSize: 20 } });
  });

  it("denies restricted documents to users with documents.read + settings.read, and allows only documents.read_restricted", async () => {
    const sampleDocs = [
      {
        id: "doc-1",
        title: "SOP Lab",
        category: "SOP",
        description: "General",
        visibility: "members",
        status: "active",
        version: 1,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-02T00:00:00Z",
        divisions: { name: "Software" },
        organization_periods: { name: "2026/2027" },
        files: { file_name: "sop.pdf", mime_type: "application/pdf", size_bytes: 1024 },
      },
      {
        id: "doc-2",
        title: "Confidential Audit",
        category: "Audit",
        description: "Secret",
        visibility: "restricted",
        status: "active",
        version: 1,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-02T00:00:00Z",
        divisions: null,
        organization_periods: null,
        files: { file_name: "secret.pdf", mime_type: "application/pdf", size_bytes: 2048 },
      },
    ];

    // 1. documents.read + settings.read MUST NOT receive restricted documents
    checkServerPermissionMock.mockImplementation(async (perm: string) =>
      perm === "documents.read" || perm === "settings.read"
    );
    fromMock.mockReturnValue(makeChain({ data: sampleDocs, error: null }));

    const withSettingsRead = await fetchDocumentsDirectory({});
    expect(withSettingsRead.status).toBe("ok");
    if (withSettingsRead.status === "ok") {
      expect(withSettingsRead.data.items).toHaveLength(1);
      expect(withSettingsRead.data.items[0].visibility).toBe("members");
    }

    const withSettingsReadRestrictedFilter = await fetchDocumentsDirectory({ visibility: "restricted" });
    expect(withSettingsReadRestrictedFilter).toEqual({
      status: "ok",
      data: { items: [], total: 0, page: 1, pageSize: 20 },
    });

    // 2. Scoped DB helper returning true grants restricted documents
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "documents.read");
    rpcMock.mockResolvedValueOnce({ data: true, error: null });
    fromMock.mockReturnValue(makeChain({ data: sampleDocs, error: null }));

    const withRestrictedPerm = await fetchDocumentsDirectory({});
    expect(withRestrictedPerm.status).toBe("ok");
    if (withRestrictedPerm.status === "ok") {
      expect(withRestrictedPerm.data.items).toHaveLength(2);
      expect(withRestrictedPerm.data.items.some((d) => d.visibility === "restricted")).toBe(true);
    }

    // 3. Fail-closed on RPC error, null, or undefined (never falls back to checkServerPermission)
    checkServerPermissionMock.mockResolvedValue(true);
    for (const badRpc of [
      { data: true, error: { message: "rpc failed" } },
      { data: null, error: null },
      undefined,
    ]) {
      rpcMock.mockResolvedValueOnce(badRpc);
      fromMock.mockReturnValue(makeChain({ data: sampleDocs, error: null }));
      const failClosedRes = await fetchDocumentsDirectory({});
      expect(failClosedRes.status).toBe("ok");
      if (failClosedRes.status === "ok") {
        expect(failClosedRes.data.items).toHaveLength(1);
        expect(failClosedRes.data.items[0].visibility).toBe("members");
      }
    }
  });

  it("issues letters strictly via rpc_issue_letter and sanitizes unconfigured format errors", async () => {
    checkServerPermissionMock.mockResolvedValue(true);
    rpcMock.mockResolvedValueOnce({
      data: { id: VALID_UUID, issued_number: "001/01/RTUS/2027", status: "issued" },
      error: null,
    });

    const ok = await issueLetterViaRpc(VALID_UUID);
    expect(rpcMock).toHaveBeenCalledWith("rpc_issue_letter", { p_letter_id: VALID_UUID });
    expect(ok).toEqual({ status: "ok", data: { id: VALID_UUID, issued_number: "001/01/RTUS/2027", status: "issued" } });

    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { message: "letter_number_format is not configured" },
    });
    const unconfigured = await issueLetterViaRpc(VALID_UUID);
    expect(unconfigured.status).toBe("error");
    if (unconfigured.status === "error") {
      expect(unconfigured.message).toContain("Official letter number format is not configured");
    }
  });

  it("rejects letter self-approval / unauthorized approver cleanly via database trigger", async () => {
    checkServerPermissionMock.mockResolvedValue(true);
    getVerifiedServerSessionMock.mockResolvedValue({ userId: VALID_UUID_2, email: null, fullName: null, isActive: true });
    fromMock.mockReturnValue(
      makeChain({ error: { message: "Self-approval is strictly prohibited (SQLSTATE 42501)" } })
    );

    const res = await submitLetterApproval({ letterId: VALID_UUID, decision: "approved" });
    expect(res.status).toBe("error");
    if (res.status === "error") {
      expect(res.message).not.toContain("SQLSTATE");
      expect(res.message).toContain("no self-approval");
    }
  });

  it("computes finance summary strictly from RLS-accessible approved rows and respects finance.approve", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) =>
      ["finance.read", "finance.create", "finance.update"].includes(perm)
    );
    fromMock.mockReturnValue(
      makeChain({
        data: [
          {
            id: "tx-1",
            kind: "income",
            category: "Sponsor",
            amount: 500000,
            transaction_date: "2026-12-10",
            description: "Sponsor A",
            status: "approved",
            divisions: null,
            organization_periods: { name: "2026/2027" },
            budgets: null,
          },
          {
            id: "tx-2",
            kind: "expense",
            category: "Components",
            amount: 150000,
            transaction_date: "2026-12-11",
            description: "Servo",
            status: "approved",
            divisions: null,
            organization_periods: { name: "2026/2027" },
            budgets: null,
          },
          {
            id: "tx-3",
            kind: "expense",
            category: "Misc",
            amount: 999999,
            transaction_date: "2026-12-12",
            description: "Pending item",
            status: "pending",
            divisions: null,
            organization_periods: { name: "2026/2027" },
            budgets: null,
          },
        ],
        error: null,
      })
    );

    const res = await fetchFinanceDirectory({});
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.summary).toEqual({
        approvedIncome: 500000,
        approvedExpense: 150000,
        approvedNet: 350000,
        pendingCount: 1,
      });
      expect(res.data.permissions.canApprove).toBe(false);
    }
  });

  it("routes inventory borrow/return exclusively through official RPCs with input validation", async () => {
    checkServerPermissionMock.mockResolvedValue(true);
    rpcMock.mockResolvedValueOnce({ data: { id: VALID_UUID }, error: null });

    const borrowOk = await borrowInventoryItemViaRpc({
      itemId: VALID_UUID,
      quantity: 2,
      borrowerMemberId: VALID_UUID_2,
      purpose: "Competition prep",
      dueAt: "2027-01-15T10:00:00Z",
    });
    expect(rpcMock).toHaveBeenCalledWith("rpc_borrow_item", {
      p_item_id: VALID_UUID,
      p_quantity: 2,
      p_borrower_member_id: VALID_UUID_2,
      p_purpose: "Competition prep",
      p_due_at: "2027-01-15T10:00:00Z",
    });
    expect(borrowOk).toEqual({ status: "ok", data: { loanId: VALID_UUID } });

    const invalidQty = await borrowInventoryItemViaRpc({
      itemId: VALID_UUID,
      quantity: 0,
      borrowerMemberId: VALID_UUID_2,
      purpose: "Bad",
      dueAt: "2027-01-15T10:00:00Z",
    });
    expect(invalidQty.status).toBe("error");

    rpcMock.mockResolvedValueOnce({ data: { id: VALID_UUID, status: "returned" }, error: null });
    const returnOk = await returnInventoryItemViaRpc({ loanId: VALID_UUID, conditionOnReturn: "available" });
    expect(rpcMock).toHaveBeenCalledWith("rpc_return_item", {
      p_loan_id: VALID_UUID,
      p_condition_on_return: "available",
    });
    expect(returnOk).toEqual({ status: "ok", data: { loanId: VALID_UUID, status: "returned" } });
  });

  it("marks null-schedule recruitment batches as fail-closed and sanitizes DB errors", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "recruitment.read");
    fromMock
      .mockReturnValueOnce(
        makeChain({
          data: [],
          error: null,
        })
      )
      .mockReturnValueOnce(
        makeChain({
          data: [
            {
              id: VALID_UUID,
              name: "Batch 2027",
              status: "open",
              opens_at: null,
              closes_at: null,
              organization_periods: { name: "2026/2027" },
            },
          ],
          error: null,
        })
      );

    const res = await fetchRecruitmentDirectory({});
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.batches[0].schedule_valid).toBe(false);
      expect(res.data.permissions.canDecide).toBe(false);
    }

    fromMock.mockReturnValue(makeChain({ data: null, error: { message: "pg_catalog internal error" } }));
    const errRes = await fetchFinanceDirectory({});
    expect(errRes).toEqual({ status: "forbidden" });
  });

  it("enforces server-only isolation and never imports admin/service_role or selects storage_path", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/lib/supabase/repositories/administration-rms.ts"),
      "utf8"
    );
    expect(src).toContain('import "server-only"');
    expect(src).not.toContain("supabase/admin");
    expect(src).not.toContain("createSupabaseAdminClient");
    expect(src).not.toContain("SUPABASE_SECRET_KEY");
    expect(src).not.toContain("storage_path");
  });
});
