import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

const checkServerPermissionMock = vi.fn();
const getVerifiedServerSessionMock = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => checkServerPermissionMock(...args),
  getVerifiedServerSession: (...args: unknown[]) => getVerifiedServerSessionMock(...args),
}));

const fromMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (...args: unknown[]) => fromMock(...args),
  })),
}));

import { createEventAction } from "@/app/portal/events/actions";
import { recordAttendanceAction } from "@/app/portal/attendance/actions";
import { updateTaskStatusAction } from "@/app/portal/tasks/actions";
import { createProjectAction } from "@/app/portal/projects/actions";
import { createKnowledgeArticleAction } from "@/app/portal/knowledge/actions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";
const IDLE = { status: "idle" as const, message: "" };

describe("Phase 4D — Role-Based Acceptance & Server Action Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects inactive or unauthenticated users on all 5 RMS Server Actions without touching DB", async () => {
    getVerifiedServerSessionMock.mockResolvedValue(null);
    checkServerPermissionMock.mockResolvedValue(true);

    const fd = new FormData();
    expect((await createEventAction(IDLE, fd)).status).toBe("error");
    expect((await recordAttendanceAction(IDLE, fd)).status).toBe("error");
    expect((await updateTaskStatusAction(IDLE, fd)).status).toBe("error");
    expect((await createProjectAction(IDLE, fd)).status).toBe("error");
    expect((await createKnowledgeArticleAction(IDLE, fd)).status).toBe("error");
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("rejects authenticated users lacking exact module permission (applicant, anggota, unauthorized)", async () => {
    getVerifiedServerSessionMock.mockResolvedValue({
      userId: VALID_UUID,
      email: "anggota@local.test",
      fullName: "Anggota",
      isActive: true,
    });
    checkServerPermissionMock.mockResolvedValue(false);

    const fd = new FormData();
    expect((await createEventAction(IDLE, fd)).message).toContain("events.create");
    expect((await recordAttendanceAction(IDLE, fd)).message).toContain("attendance.create");
    expect((await updateTaskStatusAction(IDLE, fd)).message).toContain("tasks.update");
    expect((await createProjectAction(IDLE, fd)).message).toContain("projects.create");
    expect((await createKnowledgeArticleAction(IDLE, fd)).message).toContain("knowledge.create");
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("executes authorized Server Actions using verified session.userId (never client actor) and revalidates", async () => {
    getVerifiedServerSessionMock.mockResolvedValue({
      userId: VALID_UUID,
      email: "admin@local.test",
      fullName: "Admin",
      isActive: true,
    });
    checkServerPermissionMock.mockResolvedValue(true);

    const insertSpy = vi.fn().mockResolvedValue({ error: null });
    const eqSpy = vi.fn().mockResolvedValue({ error: null });
    const updateSpy = vi.fn().mockReturnValue({ eq: eqSpy });
    fromMock.mockReturnValue({ insert: insertSpy, update: updateSpy });

    // 1. Attendance: recorded_by MUST be session.userId even if client tries to spoof it
    const attFd = new FormData();
    attFd.set("eventId", VALID_UUID);
    attFd.set("memberId", VALID_UUID_2);
    attFd.set("status", "present");
    attFd.set("recorded_by", "99999999-9999-4999-8999-999999999999");
    const attRes = await recordAttendanceAction(IDLE, attFd);
    expect(attRes.status).toBe("ok");
    expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ recorded_by: VALID_UUID }));

    // 2. Knowledge: author_id MUST be session.userId
    const kbFd = new FormData();
    kbFd.set("title", "PID Tuning");
    kbFd.set("category", "Control");
    kbFd.set("summary", "Tuning guide");
    kbFd.set("content", "Full PID guide");
    const kbRes = await createKnowledgeArticleAction(IDLE, kbFd);
    expect(kbRes.status).toBe("ok");
    expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ author_id: VALID_UUID, status: "draft" }));

    // 3. Task status update
    const taskFd = new FormData();
    taskFd.set("taskId", VALID_UUID);
    taskFd.set("status", "in_progress");
    const taskRes = await updateTaskStatusAction(IDLE, taskFd);
    expect(taskRes.status).toBe("ok");
    expect(revalidatePathMock).toHaveBeenCalledWith("/portal/tasks");
  });

  it("verifies zero service_role usage across all Phase 4D Server Actions", () => {
    const actionFiles = [
      "src/app/portal/events/actions.ts",
      "src/app/portal/attendance/actions.ts",
      "src/app/portal/tasks/actions.ts",
      "src/app/portal/projects/actions.ts",
      "src/app/portal/knowledge/actions.ts",
    ];
    for (const rel of actionFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(src).toContain('"use server"');
      expect(src).not.toContain("supabase/admin");
      expect(src).not.toContain("SUPABASE_SECRET_KEY");
    }
  });
});
