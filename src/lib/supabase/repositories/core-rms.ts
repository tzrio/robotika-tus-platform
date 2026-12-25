import "server-only";

import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RepoResult<T> =
  | { status: "ok"; data: T }
  | { status: "forbidden" }
  | { status: "error"; message: string };

export interface OrgPeriodRecord {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: "planned" | "active" | "archived";
  is_current: boolean;
}

export interface DivisionRecord {
  id: string;
  slug: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  is_active: boolean;
  sort_order: number;
  activeMemberCount: number;
}

export interface MemberDirectoryItem {
  id: string;
  member_no: string;
  status: "active" | "alumni" | "inactive" | "resigned";
  full_name: string;
  study_program: string | null;
  intake_year: number | null;
  division_id: string | null;
  division_name: string | null;
  period_name: string | null;
}

export interface MembersDirectoryResult {
  items: MemberDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OrgPositionRecord {
  id: string;
  period_id: string;
  code: string;
  title: string;
  parent_position_id: string | null;
  division_id: string | null;
  division_name: string | null;
  sort_order: number;
  holders: { member_id: string; full_name: string; status: string }[];
}

export interface OrgStructureResult {
  periods: OrgPeriodRecord[];
  selectedPeriod: OrgPeriodRecord | null;
  positions: OrgPositionRecord[];
}

export async function fetchOrganizationPeriods(): Promise<RepoResult<OrgPeriodRecord[]>> {
  const allowed = await checkServerPermission("dashboard.read");
  if (!allowed) return { status: "forbidden" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("organization_periods")
      .select("id, name, starts_on, ends_on, status, is_current")
      .order("is_current", { ascending: false })
      .order("starts_on", { ascending: false });

    if (error) {
      return { status: "error", message: "Unable to load organization periods." };
    }

    return { status: "ok", data: (data ?? []) as OrgPeriodRecord[] };
  } catch {
    return { status: "error", message: "Database connection error while loading periods." };
  }
}

export async function fetchDivisionsWithCounts(): Promise<RepoResult<DivisionRecord[]>> {
  const allowed = await checkServerPermission("divisions.read");
  if (!allowed) return { status: "forbidden" };

  try {
    const supabase = await createSupabaseServerClient();
    const [divRes, periodRes] = await Promise.all([
      supabase
        .from("divisions")
        .select("id, slug, code, name, tagline, description, is_active, sort_order")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("organization_periods")
        .select("id")
        .eq("is_current", true)
        .eq("status", "active")
        .maybeSingle(),
    ]);

    if (divRes.error) {
      return { status: "error", message: "Unable to load divisions." };
    }

    const counts = new Map<string, Set<string>>();
    if (periodRes.data?.id) {
      const { data: mpRows } = await supabase
        .from("member_periods")
        .select("division_id, member_id")
        .eq("period_id", periodRes.data.id)
        .eq("status", "active");

      for (const row of mpRows ?? []) {
        if (!row.division_id || !row.member_id) continue;
        const set = counts.get(row.division_id) ?? new Set<string>();
        set.add(row.member_id);
        counts.set(row.division_id, set);
      }
    }

    const divisions: DivisionRecord[] = (divRes.data ?? []).map((d) => ({
      id: d.id,
      slug: d.slug,
      code: d.code,
      name: d.name,
      tagline: d.tagline ?? "",
      description: d.description ?? "",
      is_active: Boolean(d.is_active),
      sort_order: d.sort_order ?? 0,
      activeMemberCount: counts.get(d.id)?.size ?? 0,
    }));

    return { status: "ok", data: divisions };
  } catch {
    return { status: "error", message: "Database connection error while loading divisions." };
  }
}

export async function fetchMembersDirectory(params: {
  q?: string;
  status?: string;
  divisionId?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<MembersDirectoryResult>> {
  const allowed = await checkServerPermission("members.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();

    let query = supabase
      .from("members")
      .select(
        "id, member_no, status, profiles!inner(full_name, study_program, intake_year), member_periods(division_id, status, divisions(name), organization_periods(name, is_current))"
      )
      .order("member_no", { ascending: true });

    if (params.status && ["active", "alumni", "inactive", "resigned"].includes(params.status)) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load member directory." };
    }

    type RawMember = {
      id: string;
      member_no: string;
      status: "active" | "alumni" | "inactive" | "resigned";
      profiles: { full_name: string; study_program: string | null; intake_year: number | null } | { full_name: string; study_program: string | null; intake_year: number | null }[];
      member_periods: Array<{
        division_id: string | null;
        status: string;
        divisions: { name: string } | { name: string }[] | null;
        organization_periods: { name: string; is_current: boolean } | { name: string; is_current: boolean }[] | null;
      }> | null;
    };

    const mapped: MemberDirectoryItem[] = ((data ?? []) as unknown as RawMember[]).map((row) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const mps = row.member_periods ?? [];
      const currentMp =
        mps.find((mp) => {
          const op = Array.isArray(mp.organization_periods) ? mp.organization_periods[0] : mp.organization_periods;
          return op?.is_current && mp.status === "active";
        }) ?? mps[0];

      const divObj = currentMp?.divisions
        ? Array.isArray(currentMp.divisions)
          ? currentMp.divisions[0]
          : currentMp.divisions
        : null;
      const opObj = currentMp?.organization_periods
        ? Array.isArray(currentMp.organization_periods)
          ? currentMp.organization_periods[0]
          : currentMp.organization_periods
        : null;

      return {
        id: row.id,
        member_no: row.member_no,
        status: row.status,
        full_name: profile?.full_name ?? "Unnamed Member",
        study_program: profile?.study_program ?? null,
        intake_year: profile?.intake_year ?? null,
        division_id: currentMp?.division_id ?? null,
        division_name: divObj?.name ?? null,
        period_name: opObj?.name ?? null,
      };
    });

    const filtered = mapped.filter((m) => {
      if (params.divisionId && m.division_id !== params.divisionId) return false;
      if (q && !m.full_name.toLowerCase().includes(q) && !m.member_no.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      },
    };
  } catch {
    return { status: "error", message: "Database connection error while loading members." };
  }
}

export async function fetchOrgStructure(periodId?: string): Promise<RepoResult<OrgStructureResult>> {
  const allowed = await checkServerPermission("structure.read");
  if (!allowed) return { status: "forbidden" };

  try {
    const supabase = await createSupabaseServerClient();
    const { data: periodRows, error: periodErr } = await supabase
      .from("organization_periods")
      .select("id, name, starts_on, ends_on, status, is_current")
      .order("is_current", { ascending: false })
      .order("starts_on", { ascending: false });

    if (periodErr) {
      return { status: "error", message: "Unable to load organization periods." };
    }

    const periods = (periodRows ?? []) as OrgPeriodRecord[];
    const selectedPeriod =
      (periodId ? periods.find((p) => p.id === periodId) : null) ??
      periods.find((p) => p.is_current) ??
      periods[0] ??
      null;

    if (!selectedPeriod) {
      return { status: "ok", data: { periods: [], selectedPeriod: null, positions: [] } };
    }

    const [posRes, mpRes] = await Promise.all([
      supabase
        .from("org_positions")
        .select("id, period_id, code, title, parent_position_id, division_id, sort_order, divisions(name)")
        .eq("period_id", selectedPeriod.id)
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true }),
      supabase
        .from("member_periods")
        .select("position_id, status, member_id, members(status, profiles(full_name))")
        .eq("period_id", selectedPeriod.id)
        .not("position_id", "is", null),
    ]);

    if (posRes.error) {
      return { status: "error", message: "Unable to load organizational positions." };
    }

    type RawHolder = {
      position_id: string | null;
      status: string;
      member_id: string;
      members: { status: string; profiles: { full_name: string } | { full_name: string }[] | null } | { status: string; profiles: { full_name: string } | { full_name: string }[] | null }[] | null;
    };

    const holdersByPos = new Map<string, { member_id: string; full_name: string; status: string }[]>();
    for (const row of (mpRes.data ?? []) as unknown as RawHolder[]) {
      if (!row.position_id) continue;
      const mem = Array.isArray(row.members) ? row.members[0] : row.members;
      const prof = mem?.profiles ? (Array.isArray(mem.profiles) ? mem.profiles[0] : mem.profiles) : null;
      const list = holdersByPos.get(row.position_id) ?? [];
      if (!list.some((h) => h.member_id === row.member_id)) {
        list.push({
          member_id: row.member_id,
          full_name: prof?.full_name ?? "Assigned Member",
          status: row.status,
        });
      }
      holdersByPos.set(row.position_id, list);
    }

    type RawPos = {
      id: string;
      period_id: string;
      code: string;
      title: string;
      parent_position_id: string | null;
      division_id: string | null;
      sort_order: number;
      divisions: { name: string } | { name: string }[] | null;
    };

    const positions: OrgPositionRecord[] = ((posRes.data ?? []) as unknown as RawPos[]).map((p) => {
      const divObj = p.divisions ? (Array.isArray(p.divisions) ? p.divisions[0] : p.divisions) : null;
      return {
        id: p.id,
        period_id: p.period_id,
        code: p.code,
        title: p.title,
        parent_position_id: p.parent_position_id,
        division_id: p.division_id,
        division_name: divObj?.name ?? null,
        sort_order: p.sort_order ?? 0,
        holders: holdersByPos.get(p.id) ?? [],
      };
    });

    return { status: "ok", data: { periods, selectedPeriod, positions } };
  } catch {
    return { status: "error", message: "Database connection error while loading structure." };
  }
}
