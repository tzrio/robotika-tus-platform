import "server-only";

import { checkServerPermission } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RepoResult } from "./core-rms";
import { unwrapOne } from "./helpers";

export interface EventDirectoryItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: string;
  status: "draft" | "planned" | "ongoing" | "completed" | "cancelled";
  starts_at: string;
  ends_at: string | null;
  location: string;
  is_online: boolean;
  is_public: boolean;
  division_name: string | null;
  period_name: string | null;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AttendanceDirectoryItem {
  id: string;
  status: "present" | "late" | "excused" | "absent" | "online_exception";
  checked_in_at: string | null;
  note: string | null;
  event_id: string;
  event_title: string;
  period_id: string | null;
  period_name: string | null;
  member_no: string;
  member_name: string;
}

export interface TaskDirectoryItem {
  id: string;
  title: string;
  description: string;
  status: "not_started" | "in_progress" | "submitted" | "under_review" | "revision_required" | "completed";
  priority: "low" | "medium" | "high";
  due_at: string;
  program_name: string;
  period_name: string | null;
  division_name: string | null;
  assignee_name: string;
}

export async function fetchEventsDirectory(params: {
  q?: string;
  status?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<EventDirectoryItem>>> {
  const allowed = await checkServerPermission("events.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("events")
      .select(
        "id, slug, title, description, type, status, starts_at, ends_at, location, is_online, is_public, divisions(name), organization_periods(name)"
      )
      .order("starts_at", { ascending: false });

    if (params.status && ["draft", "planned", "ongoing", "completed", "cancelled"].includes(params.status)) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load events." };
    }

    type RawEvent = {
      id: string;
      slug: string;
      title: string;
      description: string | null;
      type: string;
      status: EventDirectoryItem["status"];
      starts_at: string;
      ends_at: string | null;
      location: string;
      is_online: boolean;
      is_public: boolean;
      divisions: { name: string } | { name: string }[] | null;
      organization_periods: { name: string } | { name: string }[] | null;
    };

    const mapped: EventDirectoryItem[] = ((data ?? []) as unknown as RawEvent[]).map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      description: e.description ?? "",
      type: e.type,
      status: e.status,
      starts_at: e.starts_at,
      ends_at: e.ends_at,
      location: e.location,
      is_online: Boolean(e.is_online),
      is_public: Boolean(e.is_public),
      division_name: unwrapOne(e.divisions)?.name ?? null,
      period_name: unwrapOne(e.organization_periods)?.name ?? null,
    }));

    const filtered = mapped.filter((e) => {
      if (params.type && e.type.toLowerCase() !== params.type.toLowerCase()) return false;
      if (q && !e.title.toLowerCase().includes(q) && !e.location.toLowerCase().includes(q)) return false;
      return true;
    });

    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Database connection error while loading events." };
  }
}

export async function fetchAttendanceDirectory(params: {
  q?: string;
  status?: string;
  periodId?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<AttendanceDirectoryItem>>> {
  const allowed = await checkServerPermission("attendance.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("attendance_records")
      .select(
        "id, status, checked_in_at, note, event_id, events!inner(title, period_id, organization_periods(name)), members!inner(member_no, profiles(full_name))"
      )
      .order("created_at", { ascending: false });

    if (params.status && ["present", "late", "excused", "absent", "online_exception"].includes(params.status)) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load attendance records." };
    }

    type RawAtt = {
      id: string;
      status: AttendanceDirectoryItem["status"];
      checked_in_at: string | null;
      note: string | null;
      event_id: string;
      events: { title: string; period_id: string; organization_periods: { name: string } | { name: string }[] | null } | { title: string; period_id: string; organization_periods: { name: string } | { name: string }[] | null }[] | null;
      members: { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null } | { member_no: string; profiles: { full_name: string } | { full_name: string }[] | null }[] | null;
    };

    const mapped: AttendanceDirectoryItem[] = ((data ?? []) as unknown as RawAtt[]).map((r) => {
      const ev = unwrapOne(r.events);
      const mem = unwrapOne(r.members);
      const prof = unwrapOne(mem?.profiles);
      const op = unwrapOne(ev?.organization_periods);
      return {
        id: r.id,
        status: r.status,
        checked_in_at: r.checked_in_at,
        note: r.note,
        event_id: r.event_id,
        event_title: ev?.title ?? "Untitled Event",
        period_id: ev?.period_id ?? null,
        period_name: op?.name ?? null,
        member_no: mem?.member_no ?? "—",
        member_name: prof?.full_name ?? "Unnamed Member",
      };
    });

    const filtered = mapped.filter((a) => {
      if (params.periodId && a.period_id !== params.periodId) return false;
      if (
        q &&
        !a.member_name.toLowerCase().includes(q) &&
        !a.member_no.toLowerCase().includes(q) &&
        !a.event_title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Database connection error while loading attendance." };
  }
}

export async function fetchTasksDirectory(params: {
  q?: string;
  status?: string;
  priority?: string;
  page?: number;
  pageSize?: number;
}): Promise<RepoResult<PagedResult<TaskDirectoryItem>>> {
  const allowed = await checkServerPermission("tasks.read");
  if (!allowed) return { status: "forbidden" };

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim().toLowerCase() ?? "";

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("tasks")
      .select(
        "id, title, description, status, priority, due_at, programs!inner(name, organization_periods(name)), divisions(name), members!inner(profiles(full_name))"
      )
      .order("due_at", { ascending: true });

    if (
      params.status &&
      ["not_started", "in_progress", "submitted", "under_review", "revision_required", "completed"].includes(params.status)
    ) {
      query = query.eq("status", params.status);
    }
    if (params.priority && ["low", "medium", "high"].includes(params.priority)) {
      query = query.eq("priority", params.priority);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "Unable to load tasks." };
    }

    type RawTask = {
      id: string;
      title: string;
      description: string | null;
      status: TaskDirectoryItem["status"];
      priority: TaskDirectoryItem["priority"];
      due_at: string;
      programs: { name: string; organization_periods: { name: string } | { name: string }[] | null } | { name: string; organization_periods: { name: string } | { name: string }[] | null }[] | null;
      divisions: { name: string } | { name: string }[] | null;
      members: { profiles: { full_name: string } | { full_name: string }[] | null } | { profiles: { full_name: string } | { full_name: string }[] | null }[] | null;
    };

    const mapped: TaskDirectoryItem[] = ((data ?? []) as unknown as RawTask[]).map((t) => {
      const prog = unwrapOne(t.programs);
      const op = unwrapOne(prog?.organization_periods);
      const div = unwrapOne(t.divisions);
      const mem = unwrapOne(t.members);
      const prof = unwrapOne(mem?.profiles);
      return {
        id: t.id,
        title: t.title,
        description: t.description ?? "",
        status: t.status,
        priority: t.priority,
        due_at: t.due_at,
        program_name: prog?.name ?? "Unassigned Program",
        period_name: op?.name ?? null,
        division_name: div?.name ?? null,
        assignee_name: prof?.full_name ?? "Unassigned",
      };
    });

    const filtered = mapped.filter((t) => {
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.program_name.toLowerCase().includes(q) &&
        !t.assignee_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    return {
      status: "ok",
      data: { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize },
    };
  } catch {
    return { status: "error", message: "Database connection error while loading tasks." };
  }
}
