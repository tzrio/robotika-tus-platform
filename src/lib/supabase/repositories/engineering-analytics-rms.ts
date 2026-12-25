import "server-only";

import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RepoResult } from "./core-rms";
import type { PagedResult } from "./operational-rms";
import { countUniqueById, unwrapOne } from "./helpers";

// ============================================================================
// 1. PROJECTS
// ============================================================================

export interface ProjectDirectoryItem {
  id: string;
  name: string;
  description: string;
  category: string;
  status: "planning" | "active" | "on_hold" | "completed" | "cancelled";
  priority: "low" | "medium" | "high";
  start_date: string;
  target_date: string;
  actual_date: string | null;
  budget: number | null;
  repo_url: string | null;
  division_name: string | null;
  period_name: string | null;
  leader_name: string;
  member_count: number;
  milestone_total: number;
  milestone_completed: number;
}

export async function fetchProjectsDirectory(params: {
  q?: string;
  status?: string;
  priority?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<ProjectDirectoryItem>>> {
  const allowed = await checkServerPermission("projects.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("projects")
      .select(
        "id, name, description, category, status, priority, start_date, target_date, actual_date, budget, repo_url, divisions(name), organization_periods(name), leader:members!projects_leader_member_id_fkey(member_no, profiles(full_name)), project_members(member_id), project_milestones(id, status)"
      )
      .order("updated_at", { ascending: false });

    if (params.status && ["planning", "active", "on_hold", "completed", "cancelled"].includes(params.status)) {
      query = query.eq("status", params.status);
    }
    if (params.priority && ["low", "medium", "high"].includes(params.priority)) {
      query = query.eq("priority", params.priority);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load projects." };
    }

    type RawProject = {
      id: string;
      name: string;
      description: string | null;
      category: string;
      status: ProjectDirectoryItem["status"];
      priority: ProjectDirectoryItem["priority"];
      start_date: string;
      target_date: string;
      actual_date: string | null;
      budget: number | string | null;
      repo_url: string | null;
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      leader:
        | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }
        | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }[]
        | null;
      project_members: { member_id: string }[] | null;
      project_milestones: { id: string; status: string }[] | null;
    };

    const mapped: ProjectDirectoryItem[] = ((data ?? []) as unknown as RawProject[]).map((p) => {
      const leader = unwrapOne(p.leader);
      const leaderProfile = unwrapOne(leader?.profiles);
      const uniqueMembers = new Set((p.project_members ?? []).map((m) => m.member_id));
      const uniqueMilestones = new Map<string, string>();
      for (const ms of p.project_milestones ?? []) {
        uniqueMilestones.set(ms.id, ms.status);
      }
      let completed = 0;
      for (const st of uniqueMilestones.values()) {
        if (st === "completed") completed += 1;
      }

      return {
        id: p.id,
        name: p.name,
        description: p.description ?? "",
        category: p.category,
        status: p.status,
        priority: p.priority,
        start_date: p.start_date,
        target_date: p.target_date,
        actual_date: p.actual_date,
        budget: p.budget !== null && p.budget !== undefined ? Number(p.budget) : null,
        repo_url: p.repo_url,
        division_name: unwrapOne(p.divisions)?.name ?? null,
        period_name: unwrapOne(p.organization_periods)?.name ?? null,
        leader_name: leaderProfile?.full_name ?? leader?.member_no ?? "Member",
        member_count: uniqueMembers.size,
        milestone_total: uniqueMilestones.size,
        milestone_completed: completed,
      };
    });

    const catFilter = params.category?.trim().toLowerCase() ?? "";
    const filtered = mapped.filter((p) => {
      if (catFilter && !p.category.toLowerCase().includes(catFilter)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Unable to load projects." };
  }
}

// ============================================================================
// 2. KNOWLEDGE BASE
// ============================================================================

export interface KnowledgeArticleItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  status: "draft" | "in_review" | "published" | "archived";
  created_at: string;
  updated_at: string;
  division_name: string | null;
  project_name: string | null;
}

export async function fetchKnowledgeDirectory(params: {
  q?: string;
  category?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<KnowledgeArticleItem>>> {
  const allowed = await checkServerPermission("knowledge.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("knowledge_articles")
      .select("id, slug, title, summary, category, tags, status, created_at, updated_at, divisions(name), projects(name)")
      .order("updated_at", { ascending: false });

    if (params.status && ["draft", "in_review", "published", "archived"].includes(params.status)) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load knowledge articles." };
    }

    type RawArticle = {
      id: string;
      slug: string;
      title: string;
      summary: string;
      category: string;
      tags: string[] | null;
      status: KnowledgeArticleItem["status"];
      created_at: string;
      updated_at: string;
      divisions: { name: string } | { name: string }[] | null;
      projects: { name: string } | { name: string }[] | null;
    };

    const mapped: KnowledgeArticleItem[] = ((data ?? []) as unknown as RawArticle[]).map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      category: a.category,
      tags: Array.isArray(a.tags) ? a.tags : [],
      status: a.status,
      created_at: a.created_at,
      updated_at: a.updated_at,
      division_name: unwrapOne(a.divisions)?.name ?? null,
      project_name: unwrapOne(a.projects)?.name ?? null,
    }));

    const catFilter = params.category?.trim().toLowerCase() ?? "";
    const filtered = mapped.filter((a) => {
      if (catFilter && !a.category.toLowerCase().includes(catFilter)) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Unable to load knowledge articles." };
  }
}

// ============================================================================
// 3. ANALYTICS (Strictly RLS-Scoped, Deduplicated, No Service-Role)
// ============================================================================

export interface AnalyticsSummaryData {
  membersActive: number | null;
  divisionsActive: number | null;
  eventsTotal: number | null;
  eventsCompleted: number | null;
  tasksTotal: number | null;
  tasksCompleted: number | null;
  projectsTotal: number | null;
  projectsActive: number | null;
  knowledgePublished: number | null;
  partialScopeNotice: boolean;
}

export async function fetchAnalyticsSummary(): Promise<RepoResult<AnalyticsSummaryData>> {
  const allowed = await checkServerPermission("analytics.read");
  if (!allowed) return { status: "forbidden" };

  try {
    const supabase = await createSupabaseServerClient();
    // Flat primary-key queries without one-to-many joins to guarantee zero duplicate counting.
    const [membersRes, divisionsRes, eventsRes, tasksRes, projectsRes, knowledgeRes] = await Promise.all([
      supabase.from("members").select("id, status"),
      supabase.from("divisions").select("id, is_active"),
      supabase.from("events").select("id, status"),
      supabase.from("tasks").select("id, status"),
      supabase.from("projects").select("id, status"),
      supabase.from("knowledge_articles").select("id, status"),
    ]);

    const partialScopeNotice = Boolean(
      membersRes.error ||
        divisionsRes.error ||
        eventsRes.error ||
        tasksRes.error ||
        projectsRes.error ||
        knowledgeRes.error
    );

    return {
      status: "ok",
      data: {
        membersActive: membersRes.error
          ? null
          : countUniqueById(membersRes.data as { id: string; status: string }[], (r) => r.status === "active"),
        divisionsActive: divisionsRes.error
          ? null
          : countUniqueById(divisionsRes.data as { id: string; is_active: boolean }[], (r) => r.is_active),
        eventsTotal: eventsRes.error ? null : countUniqueById(eventsRes.data as { id: string }[]),
        eventsCompleted: eventsRes.error
          ? null
          : countUniqueById(eventsRes.data as { id: string; status: string }[], (r) => r.status === "completed"),
        tasksTotal: tasksRes.error ? null : countUniqueById(tasksRes.data as { id: string }[]),
        tasksCompleted: tasksRes.error
          ? null
          : countUniqueById(tasksRes.data as { id: string; status: string }[], (r) => r.status === "completed"),
        projectsTotal: projectsRes.error ? null : countUniqueById(projectsRes.data as { id: string }[]),
        projectsActive: projectsRes.error
          ? null
          : countUniqueById(projectsRes.data as { id: string; status: string }[], (r) => r.status === "active"),
        knowledgePublished: knowledgeRes.error
          ? null
          : countUniqueById(knowledgeRes.data as { id: string; status: string }[], (r) => r.status === "published"),
        partialScopeNotice,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load analytics summary." };
  }
}
