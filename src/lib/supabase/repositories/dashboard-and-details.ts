import "server-only";

import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UUID_REGEX, countUniqueById, unwrapOne } from "./helpers";

export type DetailResult<T> =
  | { status: "ok"; data: T }
  | { status: "forbidden" }
  | { status: "not_found" }
  | { status: "error"; message: string };

// ============================================================================
// A. RMS DASHBOARD (Strictly RLS-Scoped, Deduplicated, No Mock Fallback)
// ============================================================================

export interface DashboardSummaryData {
  currentPeriodName: string | null;
  membersActive: number | null;
  eventsUpcoming: number | null;
  tasksOpen: number | null;
  projectsActive: number | null;
  partialScopeNotice: boolean;
}

export async function fetchDashboardSummary(): Promise<DetailResult<DashboardSummaryData>> {
  const allowed = await checkServerPermission("dashboard.read");
  if (!allowed) return { status: "forbidden" };

  try {
    const supabase = await createSupabaseServerClient();
    const [periodRes, membersRes, eventsRes, tasksRes, projectsRes] = await Promise.all([
      supabase.from("organization_periods").select("id, name, is_current").eq("is_current", true).limit(1),
      supabase.from("members").select("id, status"),
      supabase.from("events").select("id, status"),
      supabase.from("tasks").select("id, status"),
      supabase.from("projects").select("id, status"),
    ]);

    const partialScopeNotice = Boolean(
      membersRes.error || eventsRes.error || tasksRes.error || projectsRes.error
    );

    const currentPeriod = (periodRes.data ?? [])[0] as { name: string } | undefined;

    return {
      status: "ok",
      data: {
        currentPeriodName: periodRes.error ? null : (currentPeriod?.name ?? null),
        membersActive: membersRes.error
          ? null
          : countUniqueById(membersRes.data as { id: string; status: string }[], (r) => r.status === "active"),
        eventsUpcoming: eventsRes.error
          ? null
          : countUniqueById(
              eventsRes.data as { id: string; status: string }[],
              (r) => r.status === "planned" || r.status === "ongoing"
            ),
        tasksOpen: tasksRes.error
          ? null
          : countUniqueById(
              tasksRes.data as { id: string; status: string }[],
              (r) => r.status !== "completed"
            ),
        projectsActive: projectsRes.error
          ? null
          : countUniqueById(projectsRes.data as { id: string; status: string }[], (r) => r.status === "active"),
        partialScopeNotice,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load dashboard summary." };
  }
}

// ============================================================================
// B. RMS DETAIL PAGES (1..8)
// ============================================================================

export async function fetchMemberDetail(id: string): Promise<
  DetailResult<{
    id: string;
    member_no: string;
    status: string;
    full_name: string;
    nim: string | null;
    study_program: string | null;
    joined_period: string | null;
    divisions: string[];
  }>
> {
  const allowed = await checkServerPermission("members.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("members")
      .select(
        "id, member_no, status, profiles(full_name, nim, study_program), organization_periods!members_joined_period_id_fkey(name), member_periods(divisions(name))"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load member details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      member_no: string;
      status: string;
      profiles: { full_name: string; nim: string | null; study_program: string | null } | { full_name: string; nim: string | null; study_program: string | null }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      member_periods: { divisions: { name: string } | { name: string }[] | null }[] | null;
    };
    const row = data as unknown as Raw;
    const profile = unwrapOne(row.profiles);
    const divs = Array.from(
      new Set((row.member_periods ?? []).map((mp) => unwrapOne(mp.divisions)?.name).filter(Boolean) as string[])
    );

    return {
      status: "ok",
      data: {
        id: row.id,
        member_no: row.member_no,
        status: row.status,
        full_name: profile?.full_name ?? row.member_no,
        nim: profile?.nim ?? null,
        study_program: profile?.study_program ?? null,
        joined_period: unwrapOne(row.organization_periods)?.name ?? null,
        divisions: divs,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load member details." };
  }
}

export async function fetchDivisionDetail(id: string): Promise<
  DetailResult<{
    id: string;
    code: string;
    name: string;
    tagline: string;
    description: string;
    is_active: boolean;
    responsibilities: string[];
    expertise: string[];
  }>
> {
  const allowed = await checkServerPermission("divisions.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("divisions")
      .select("id, code, name, tagline, description, is_active, responsibilities, expertise")
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load division details." };
    if (!data) return { status: "not_found" };

    return {
      status: "ok",
      data: {
        id: data.id,
        code: data.code,
        name: data.name,
        tagline: data.tagline ?? "",
        description: data.description ?? "",
        is_active: Boolean(data.is_active),
        responsibilities: Array.isArray(data.responsibilities) ? data.responsibilities : [],
        expertise: Array.isArray(data.expertise) ? data.expertise : [],
      },
    };
  } catch {
    return { status: "error", message: "Unable to load division details." };
  }
}

export async function fetchEventDetail(id: string): Promise<
  DetailResult<{
    id: string;
    title: string;
    description: string;
    type: string;
    status: string;
    starts_at: string;
    ends_at: string | null;
    location: string;
    is_online: boolean;
    is_public: boolean;
    division_name: string | null;
    period_name: string | null;
  }>
> {
  const allowed = await checkServerPermission("events.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("events")
      .select(
        "id, title, description, type, status, starts_at, ends_at, location, is_online, is_public, divisions(name), organization_periods(name)"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load event details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      title: string;
      description: string | null;
      type: string;
      status: string;
      starts_at: string;
      ends_at: string | null;
      location: string;
      is_online: boolean;
      is_public: boolean;
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
    };
    const row = data as unknown as Raw;

    return {
      status: "ok",
      data: {
        id: row.id,
        title: row.title,
        description: row.description ?? "",
        type: row.type,
        status: row.status,
        starts_at: row.starts_at,
        ends_at: row.ends_at,
        location: row.location,
        is_online: Boolean(row.is_online),
        is_public: Boolean(row.is_public),
        division_name: unwrapOne(row.divisions)?.name ?? null,
        period_name: unwrapOne(row.organization_periods)?.name ?? null,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load event details." };
  }
}

export async function fetchTaskDetail(id: string): Promise<
  DetailResult<{
    id: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    due_at: string;
    program_name: string;
    division_name: string | null;
    assignee_name: string;
  }>
> {
  const allowed = await checkServerPermission("tasks.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tasks")
      .select(
        "id, title, description, status, priority, due_at, programs(name), divisions(name), assignee:members!tasks_assignee_member_id_fkey(member_no, profiles(full_name))"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load task details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      title: string;
      description: string | null;
      status: string;
      priority: string;
      due_at: string;
      programs: { name: string } | { name: string }[] | null;
      divisions: { name: string } | { name: string }[] | null;
      assignee: { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null } | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }[] | null;
    };
    const row = data as unknown as Raw;
    const assignee = unwrapOne(row.assignee);
    const profile = unwrapOne(assignee?.profiles);

    return {
      status: "ok",
      data: {
        id: row.id,
        title: row.title,
        description: row.description ?? "",
        status: row.status,
        priority: row.priority,
        due_at: row.due_at,
        program_name: unwrapOne(row.programs)?.name ?? "-",
        division_name: unwrapOne(row.divisions)?.name ?? null,
        assignee_name: profile?.full_name ?? assignee?.member_no ?? "Unassigned",
      },
    };
  } catch {
    return { status: "error", message: "Unable to load task details." };
  }
}

export async function fetchLetterDetail(id: string): Promise<
  DetailResult<{
    id: string;
    direction: string;
    category_code: string;
    category_name: string;
    subject: string;
    recipient: string;
    sender: string;
    body: string;
    status: string;
    signature_status: string;
    issued_number: string | null;
    created_at: string;
    approvals: { id: string; decision: string; note: string | null; decided_at: string }[];
  }>
> {
  const allowed = await checkServerPermission("letters.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("letters")
      .select(
        "id, direction, category_code, subject, recipient, sender, body, status, signature_status, issued_number, created_at, letter_categories(name), letter_approvals(id, decision, note, decided_at)"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load letter details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      direction: string;
      category_code: string;
      subject: string;
      recipient: string;
      sender: string;
      body: string;
      status: string;
      signature_status: string;
      issued_number: string | null;
      created_at: string;
      letter_categories: { name: string } | { name: string }[] | null;
      letter_approvals: { id: string; decision: string; note: string | null; decided_at: string }[] | null;
    };
    const row = data as unknown as Raw;

    return {
      status: "ok",
      data: {
        id: row.id,
        direction: row.direction,
        category_code: row.category_code,
        category_name: unwrapOne(row.letter_categories)?.name ?? row.category_code,
        subject: row.subject,
        recipient: row.recipient,
        sender: row.sender,
        body: row.body,
        status: row.status,
        signature_status: row.signature_status,
        issued_number: row.issued_number,
        created_at: row.created_at,
        approvals: Array.isArray(row.letter_approvals) ? row.letter_approvals : [],
      },
    };
  } catch {
    return { status: "error", message: "Unable to load letter details." };
  }
}

export async function fetchApplicantDetail(id: string): Promise<
  DetailResult<{
    id: string;
    full_name: string;
    nim: string;
    study_program: string;
    intake_year: number;
    stage: string;
    decision: string | null;
    decided_at: string | null;
    transferred_member_id: string | null;
    registered_at: string;
    preferred_division_name: string;
    second_choice_division_name: string | null;
    batch_name: string | null;
  }>
> {
  const allowed = await checkServerPermission("recruitment.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("recruitment_applicants")
      .select(
        "id, full_name, nim, study_program, intake_year, stage, decision, decided_at, transferred_member_id, registered_at, recruitment_batches(name), preferred_division:divisions!recruitment_applicants_preferred_division_id_fkey(name), second_choice_division:divisions!recruitment_applicants_second_choice_division_id_fkey(name)"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load applicant details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      full_name: string;
      nim: string;
      study_program: string;
      intake_year: number;
      stage: string;
      decision: string | null;
      decided_at: string | null;
      transferred_member_id: string | null;
      registered_at: string;
      recruitment_batches: { name: string } | { name: string }[] | null;
      preferred_division: { name: string } | { name: string }[] | null;
      second_choice_division: { name: string } | { name: string }[] | null;
    };
    const row = data as unknown as Raw;

    return {
      status: "ok",
      data: {
        id: row.id,
        full_name: row.full_name,
        nim: row.nim,
        study_program: row.study_program,
        intake_year: row.intake_year,
        stage: row.stage,
        decision: row.decision,
        decided_at: row.decided_at,
        transferred_member_id: row.transferred_member_id,
        registered_at: row.registered_at,
        preferred_division_name: unwrapOne(row.preferred_division)?.name ?? "-",
        second_choice_division_name: unwrapOne(row.second_choice_division)?.name ?? null,
        batch_name: unwrapOne(row.recruitment_batches)?.name ?? null,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load applicant details." };
  }
}

export async function fetchProjectDetail(id: string): Promise<
  DetailResult<{
    id: string;
    name: string;
    description: string;
    category: string;
    status: string;
    priority: string;
    start_date: string;
    target_date: string;
    actual_date: string | null;
    repo_url: string | null;
    division_name: string | null;
    period_name: string | null;
    milestones: { id: string; title: string; due_on: string; status: string; progress: number }[];
  }>
> {
  const allowed = await checkServerPermission("projects.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("projects")
      .select(
        "id, name, description, category, status, priority, start_date, target_date, actual_date, repo_url, divisions(name), organization_periods(name), project_milestones(id, title, due_on, status, progress)"
      )
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load project details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      name: string;
      description: string | null;
      category: string;
      status: string;
      priority: string;
      start_date: string;
      target_date: string;
      actual_date: string | null;
      repo_url: string | null;
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
      project_milestones: { id: string; title: string; due_on: string; status: string; progress: number }[] | null;
    };
    const row = data as unknown as Raw;

    return {
      status: "ok",
      data: {
        id: row.id,
        name: row.name,
        description: row.description ?? "",
        category: row.category,
        status: row.status,
        priority: row.priority,
        start_date: row.start_date,
        target_date: row.target_date,
        actual_date: row.actual_date,
        repo_url: row.repo_url,
        division_name: unwrapOne(row.divisions)?.name ?? null,
        period_name: unwrapOne(row.organization_periods)?.name ?? null,
        milestones: Array.isArray(row.project_milestones) ? row.project_milestones : [],
      },
    };
  } catch {
    return { status: "error", message: "Unable to load project details." };
  }
}

export async function fetchKnowledgeDetail(id: string): Promise<
  DetailResult<{
    id: string;
    slug: string;
    title: string;
    summary: string;
    content: string;
    category: string;
    tags: string[];
    status: string;
    updated_at: string;
    division_name: string | null;
    project_name: string | null;
  }>
> {
  const allowed = await checkServerPermission("knowledge.read");
  if (!allowed) return { status: "forbidden" };
  if (!UUID_REGEX.test(id)) return { status: "not_found" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("knowledge_articles")
      .select("id, slug, title, summary, content, category, tags, status, updated_at, divisions(name), projects(name)")
      .eq("id", id)
      .maybeSingle();

    if (error) return { status: "error", message: "Unable to load article details." };
    if (!data) return { status: "not_found" };

    type Raw = {
      id: string;
      slug: string;
      title: string;
      summary: string;
      content: string;
      category: string;
      tags: string[] | null;
      status: string;
      updated_at: string;
      divisions: { name: string } | { name: string }[] | null;
      projects: { name: string } | { name: string }[] | null;
    };
    const row = data as unknown as Raw;

    return {
      status: "ok",
      data: {
        id: row.id,
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        content: row.content,
        category: row.category,
        tags: Array.isArray(row.tags) ? row.tags : [],
        status: row.status,
        updated_at: row.updated_at,
        division_name: unwrapOne(row.divisions)?.name ?? null,
        project_name: unwrapOne(row.projects)?.name ?? null,
      },
    };
  } catch {
    return { status: "error", message: "Unable to load article details." };
  }
}
