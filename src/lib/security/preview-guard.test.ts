import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "./preview-guard";

const mockRevalidatePath = vi.fn();
const mockGetVerifiedServerSession = vi.fn();
const mockCheckServerPermission = vi.fn();
const mockCreateSupabaseServerClient = vi.fn();
const mockCreateSupabaseAdminClient = vi.fn();

vi.mock("server-only", () => ({}));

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

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => mockCreateSupabaseAdminClient(),
}));

import { borrowInventoryAction, returnInventoryAction } from "@/app/portal/inventory/actions";
import { createEventAction } from "@/app/portal/events/actions";
import { recordAttendanceAction } from "@/app/portal/attendance/actions";
import { updateTaskStatusAction } from "@/app/portal/tasks/actions";
import { createProjectAction } from "@/app/portal/projects/actions";
import { createKnowledgeArticleAction } from "@/app/portal/knowledge/actions";
import { updateOrganizationSettingAction } from "@/app/portal/settings/actions";
import { POST as postContact } from "@/app/api/public/contact/route";
import { POST as postRecruitment } from "@/app/api/public/recruitment/route";
import {
  issueLetterViaRpc,
  submitLetterApproval,
  transferApplicantViaRpc,
} from "@/lib/supabase/repositories/administration-rms";

describe("Phase 5B.3 — Preview Read-Only Protection", () => {
  const origVercelEnv = process.env.VERCEL_ENV;
  const idle = { status: "idle" as const, message: "" };
  const sampleUuid = "11111111-1111-4111-8111-111111111111";

  afterEach(() => {
    vi.clearAllMocks();
    if (origVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = origVercelEnv;
  });

  it("detects VERCEL_ENV=preview strictly without affecting production or development", () => {
    delete process.env.VERCEL_ENV;
    expect(isPreviewReadOnlyEnvironment()).toBe(false);

    process.env.VERCEL_ENV = "development";
    expect(isPreviewReadOnlyEnvironment()).toBe(false);

    process.env.VERCEL_ENV = "production";
    expect(isPreviewReadOnlyEnvironment()).toBe(false);

    process.env.VERCEL_ENV = "preview";
    expect(isPreviewReadOnlyEnvironment()).toBe(true);
  });

  it("blocks all 7 Server Actions and both public API routes in Preview without executing any DB/RPC call", async () => {
    process.env.VERCEL_ENV = "preview";
    const fd = new FormData();

    const results = await Promise.all([
      borrowInventoryAction(idle, fd),
      returnInventoryAction(idle, fd),
      createEventAction(idle, fd),
      recordAttendanceAction(idle, fd),
      updateTaskStatusAction(idle, fd),
      createProjectAction(idle, fd),
      createKnowledgeArticleAction(idle, fd),
      updateOrganizationSettingAction(idle, fd),
    ]);

    for (const res of results) {
      expect(res.status).toBe("error");
      expect(res.message).toBe(PREVIEW_READ_ONLY_ERROR_MESSAGE);
    }

    const contactRes = await postContact(
      new Request("https://preview.example.com/api/public/contact", {
        method: "POST",
        body: JSON.stringify({}),
      })
    );
    expect(contactRes.status).toBe(403);

    const recruitmentRes = await postRecruitment(
      new Request("https://preview.example.com/api/public/recruitment", {
        method: "POST",
        body: JSON.stringify({}),
      })
    );
    expect(recruitmentRes.status).toBe(403);

    // Guarantee zero database/RPC/session calls were executed
    expect(mockCreateSupabaseServerClient).not.toHaveBeenCalled();
    expect(mockCreateSupabaseAdminClient).not.toHaveBeenCalled();
    expect(mockGetVerifiedServerSession).not.toHaveBeenCalled();
    expect(mockCheckServerPermission).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("allows authorized mutation in Production when permission is valid", async () => {
    process.env.VERCEL_ENV = "production";
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: sampleUuid });
    mockCheckServerPermission.mockResolvedValueOnce(true);

    const mockEq = vi.fn().mockResolvedValueOnce({ error: null });
    const mockUpdate = vi.fn().mockReturnValueOnce({ eq: mockEq });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ update: mockUpdate }),
    });

    const fd = new FormData();
    fd.set("taskId", sampleUuid);
    fd.set("status", "in_progress");

    const res = await updateTaskStatusAction(idle, fd);
    expect(res.status).toBe("ok");
    expect(mockCreateSupabaseServerClient).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith({ status: "in_progress" });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/portal/tasks");
  });

  it("preserves normal Development behavior when VERCEL_ENV is unset", async () => {
    delete process.env.VERCEL_ENV;
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: sampleUuid });
    mockCheckServerPermission.mockResolvedValueOnce(true);

    const mockInsert = vi.fn().mockResolvedValueOnce({ error: null });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ insert: mockInsert }),
    });

    const fd = new FormData();
    fd.set("title", "Dev Article");
    fd.set("category", "Hardware");
    fd.set("summary", "Summary");
    fd.set("content", "Body content");

    const res = await createKnowledgeArticleAction(idle, fd);
    expect(res.status).toBe("ok");
    expect(mockCreateSupabaseServerClient).toHaveBeenCalledTimes(1);
    expect(mockInsert).toHaveBeenCalledTimes(1);
  });

  it("blocks unused administration-rms mutation repositories in Preview without touching DB/RPC, and allows them in Production/Development", async () => {
    process.env.VERCEL_ENV = "preview";
    const [rIssue, rApprove, rTransfer] = await Promise.all([
      issueLetterViaRpc(sampleUuid),
      submitLetterApproval({ letterId: sampleUuid, decision: "approved" }),
      transferApplicantViaRpc({ applicantId: sampleUuid, memberNo: "M-001" }),
    ]);

    for (const r of [rIssue, rApprove, rTransfer]) {
      expect(r).toEqual({ status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE });
    }
    expect(mockCheckServerPermission).not.toHaveBeenCalled();
    expect(mockGetVerifiedServerSession).not.toHaveBeenCalled();
    expect(mockCreateSupabaseServerClient).not.toHaveBeenCalled();

    // Production: proceeds past guard to permission + RPC
    process.env.VERCEL_ENV = "production";
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const mockRpc = vi.fn().mockResolvedValueOnce({
      data: [{ id: sampleUuid, issued_number: "01.001/RBK-TUS/XII/2026", status: "issued" }],
      error: null,
    });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({ rpc: mockRpc });

    const prodIssue = await issueLetterViaRpc(sampleUuid);
    expect(prodIssue.status).toBe("ok");
    expect(mockRpc).toHaveBeenCalledWith("rpc_issue_letter", { p_letter_id: sampleUuid });

    // Development: proceeds past guard to permission + insert
    delete process.env.VERCEL_ENV;
    mockCheckServerPermission.mockResolvedValueOnce(true);
    mockGetVerifiedServerSession.mockResolvedValueOnce({ userId: sampleUuid });
    const mockInsert = vi.fn().mockResolvedValueOnce({ error: null });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({
      from: vi.fn().mockReturnValueOnce({ insert: mockInsert }),
    });

    const devApprove = await submitLetterApproval({ letterId: sampleUuid, decision: "approved" });
    expect(devApprove.status).toBe("ok");
    expect(mockInsert).toHaveBeenCalledTimes(1);

    // Production: transferApplicantViaRpc proceeds past guard to permission + RPC
    process.env.VERCEL_ENV = "production";
    mockCheckServerPermission.mockResolvedValueOnce(true);
    const mockTransferRpc = vi.fn().mockResolvedValueOnce({
      data: [{ id: sampleUuid, member_no: "M-001" }],
      error: null,
    });
    mockCreateSupabaseServerClient.mockResolvedValueOnce({ rpc: mockTransferRpc });

    const prodTransfer = await transferApplicantViaRpc({
      applicantId: sampleUuid,
      memberNo: "M-001",
    });
    expect(prodTransfer).toEqual({
      status: "ok",
      data: { memberId: sampleUuid, memberNo: "M-001" },
    });
    expect(mockTransferRpc).toHaveBeenCalledWith("rpc_transfer_applicant", {
      p_applicant_id: sampleUuid,
      p_member_no: "M-001",
      p_division_id: null,
    });
  });
});
