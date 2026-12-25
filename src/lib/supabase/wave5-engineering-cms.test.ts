import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const checkServerPermissionMock = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => checkServerPermissionMock(...args),
}));

const fromMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (...args: unknown[]) => fromMock(...args),
  })),
}));

const publicFromMock = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: (...args: unknown[]) => publicFromMock(...args),
  })),
}));

vi.mock("@/lib/supabase/env", () => ({
  getPublicSupabaseEnv: () => ({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" }),
}));

import {
  fetchAnalyticsSummary,
  fetchKnowledgeDirectory,
  fetchProjectsDirectory,
} from "./repositories/engineering-analytics-rms";
import {
  fetchPublicAchievements,
  fetchPublicDivisions,
  fetchPublicEvents,
  fetchPublicNews,
  fetchPublicOrgPositions,
  fetchPublicOrganizationPeriods,
  fetchPublicRecruitmentBatches,
} from "./repositories/public-cms";

function makeChain(result: { data?: unknown; error?: unknown }) {
  const chain = {
    select: () => chain,
    order: () => chain,
    eq: () => chain,
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

describe("Phase 4C Wave 5 — Projects, Knowledge Base, Analytics & Public CMS", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed on Projects, Knowledge, and Analytics when permission is denied", async () => {
    checkServerPermissionMock.mockResolvedValue(false);

    expect(await fetchProjectsDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchKnowledgeDirectory({})).toEqual({ status: "forbidden" });
    expect(await fetchAnalyticsSummary()).toEqual({ status: "forbidden" });
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("deduplicates project members and milestones and supports search/pagination", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "projects.read");
    fromMock.mockReturnValue(
      makeChain({
        data: [
          {
            id: "proj-1",
            name: "Autonomous Rover",
            description: "ROS2 navigation",
            category: "Robotics",
            status: "active",
            priority: "high",
            start_date: "2026-10-01",
            target_date: "2027-03-01",
            actual_date: null,
            budget: 2500000,
            repo_url: "https://github.com/robotika-tus/rover",
            divisions: { name: "Software" },
            organization_periods: { name: "2026/2027" },
            leader: { member_no: "RTUS-01", profiles: { full_name: "Alya" } },
            project_members: [{ member_id: "m1" }, { member_id: "m1" }, { member_id: "m2" }],
            project_milestones: [
              { id: "ms1", status: "completed" },
              { id: "ms1", status: "completed" },
              { id: "ms2", status: "in_progress" },
            ],
          },
        ],
        error: null,
      })
    );

    const res = await fetchProjectsDirectory({ q: "rover", page: 1, pageSize: 10 });
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.items).toHaveLength(1);
      expect(res.data.items[0].member_count).toBe(2);
      expect(res.data.items[0].milestone_total).toBe(2);
      expect(res.data.items[0].milestone_completed).toBe(1);
    }
  });

  it("loads Knowledge Base articles with tag search and sanitizes DB errors", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "knowledge.read");
    fromMock.mockReturnValueOnce(
      makeChain({
        data: [
          {
            id: "kb-1",
            slug: "ros2-setup",
            title: "ROS2 Setup Guide",
            summary: "Installing Humble",
            category: "Software",
            tags: ["ros2", "linux"],
            status: "published",
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
            divisions: { name: "Software" },
            projects: { name: "Autonomous Rover" },
          },
        ],
        error: null,
      })
    );

    const ok = await fetchKnowledgeDirectory({ q: "ros2" });
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      expect(ok.data.items).toHaveLength(1);
      expect(ok.data.items[0].title).toBe("ROS2 Setup Guide");
    }

    fromMock.mockReturnValueOnce(makeChain({ data: null, error: { message: "pg_catalog internal" } }));
    const err = await fetchKnowledgeDirectory({});
    expect(err).toEqual({ status: "error", message: "Unable to load knowledge articles." });
  });

  it("deduplicates Analytics counts and handles partial RLS scope without crashing", async () => {
    checkServerPermissionMock.mockImplementation(async (perm: string) => perm === "analytics.read");
    fromMock
      .mockReturnValueOnce(makeChain({ data: [{ id: "m1", status: "active" }, { id: "m1", status: "active" }], error: null }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "d1", is_active: true }], error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: { message: "RLS denied" } }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "t1", status: "completed" }, { id: "t2", status: "in_progress" }], error: null }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "p1", status: "active" }], error: null }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "k1", status: "published" }], error: null }));

    const res = await fetchAnalyticsSummary();
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.membersActive).toBe(1);
      expect(res.data.divisionsActive).toBe(1);
      expect(res.data.eventsTotal).toBeNull();
      expect(res.data.tasksTotal).toBe(2);
      expect(res.data.tasksCompleted).toBe(1);
      expect(res.data.projectsActive).toBe(1);
      expect(res.data.knowledgePublished).toBe(1);
      expect(res.data.partialScopeNotice).toBe(true);
    }
  });

  it("queries all 7 public_* security-barrier views via anon client", async () => {
    publicFromMock.mockReturnValue(makeChain({ data: [], error: null }));

    expect((await fetchPublicDivisions()).status).toBe("ok");
    expect((await fetchPublicEvents()).status).toBe("ok");
    expect((await fetchPublicNews()).status).toBe("ok");
    expect((await fetchPublicAchievements()).status).toBe("ok");
    expect((await fetchPublicRecruitmentBatches()).status).toBe("ok");
    expect((await fetchPublicOrganizationPeriods()).status).toBe("ok");
    expect((await fetchPublicOrgPositions()).status).toBe("ok");

    const queriedViews = publicFromMock.mock.calls.map((c) => c[0]);
    expect(queriedViews).toEqual([
      "public_divisions",
      "public_events",
      "public_news",
      "public_achievements",
      "public_recruitment_batches",
      "public_organization_periods",
      "public_org_positions",
    ]);
  });

  it("enforces server-only isolation and zero service_role or settings.read fallback in Wave 5 repos", () => {
    const engSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/supabase/repositories/engineering-analytics-rms.ts"),
      "utf8"
    );
    const pubSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/supabase/repositories/public-cms.ts"),
      "utf8"
    );

    for (const src of [engSrc, pubSrc]) {
      expect(src).toContain('import "server-only"');
      expect(src).not.toContain("supabase/admin");
      expect(src).not.toContain("createSupabaseAdminClient");
      expect(src).not.toContain("SUPABASE_SECRET_KEY");
      expect(src).not.toContain("settings.read");
    }
  });
});
