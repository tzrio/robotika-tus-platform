import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

export type PublicQueryResult<T> =
  | { status: "ok"; data: T }
  | { status: "error"; message: string };

function createPublicAnonClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface PublicDivisionView {
  id: string;
  slug: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  responsibilities: string[];
  expertise: string[];
  sort_order: number;
}

export interface PublicEventView {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: string;
  location: string;
  is_online: boolean;
  starts_at: string;
  ends_at: string | null;
  status: "planned" | "ongoing" | "completed";
  division_id: string | null;
}

export interface PublicNewsView {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: unknown;
  category: string;
  featured: boolean;
  published_at: string | null;
  created_at: string;
}

export interface PublicAchievementView {
  id: string;
  slug: string;
  title: string;
  competition_name: string;
  category: string;
  level: string;
  result: string;
  year: number;
  team_name: string;
  division_id: string | null;
  description: string;
}

export interface PublicRecruitmentBatchView {
  id: string;
  period_id: string;
  name: string;
  status: "announced_not_open" | "open";
  opens_at: string | null;
  closes_at: string | null;
  created_at: string;
}

export interface PublicOrgPeriodView {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: string;
}

export interface PublicOrgPositionView {
  id: string;
  period_id: string;
  code: string;
  title: string;
  parent_position_id: string | null;
  division_id: string | null;
  sort_order: number;
}

export async function fetchPublicDivisions(): Promise<PublicQueryResult<PublicDivisionView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_divisions")
      .select("id, slug, code, name, tagline, description, responsibilities, expertise, sort_order")
      .order("sort_order", { ascending: true });
    if (error) return { status: "error", message: "Unable to load divisions." };
    return { status: "ok", data: (data ?? []) as PublicDivisionView[] };
  } catch {
    return { status: "error", message: "Unable to load divisions." };
  }
}

export async function fetchPublicEvents(): Promise<PublicQueryResult<PublicEventView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_events")
      .select("id, slug, title, description, type, location, is_online, starts_at, ends_at, status, division_id")
      .order("starts_at", { ascending: false });
    if (error) return { status: "error", message: "Unable to load public activities." };
    return { status: "ok", data: (data ?? []) as PublicEventView[] };
  } catch {
    return { status: "error", message: "Unable to load public activities." };
  }
}

export async function fetchPublicNews(): Promise<PublicQueryResult<PublicNewsView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_news")
      .select("id, slug, title, excerpt, body, category, featured, published_at, created_at")
      .order("published_at", { ascending: false });
    if (error) return { status: "error", message: "Unable to load news articles." };
    return { status: "ok", data: (data ?? []) as PublicNewsView[] };
  } catch {
    return { status: "error", message: "Unable to load news articles." };
  }
}

export async function fetchPublicAchievements(): Promise<PublicQueryResult<PublicAchievementView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_achievements")
      .select("id, slug, title, competition_name, category, level, result, year, team_name, division_id, description")
      .order("year", { ascending: false });
    if (error) return { status: "error", message: "Unable to load achievements." };
    return { status: "ok", data: (data ?? []) as PublicAchievementView[] };
  } catch {
    return { status: "error", message: "Unable to load achievements." };
  }
}

export async function fetchPublicRecruitmentBatches(): Promise<PublicQueryResult<PublicRecruitmentBatchView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_recruitment_batches")
      .select("id, period_id, name, status, opens_at, closes_at, created_at")
      .order("created_at", { ascending: false });
    if (error) return { status: "error", message: "Unable to load recruitment batches." };
    return { status: "ok", data: (data ?? []) as PublicRecruitmentBatchView[] };
  } catch {
    return { status: "error", message: "Unable to load recruitment batches." };
  }
}

export async function fetchPublicOrganizationPeriods(): Promise<PublicQueryResult<PublicOrgPeriodView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_organization_periods")
      .select("id, name, starts_on, ends_on, status");
    if (error) return { status: "error", message: "Unable to load organization period." };
    return { status: "ok", data: (data ?? []) as PublicOrgPeriodView[] };
  } catch {
    return { status: "error", message: "Unable to load organization period." };
  }
}

export async function fetchPublicOrgPositions(): Promise<PublicQueryResult<PublicOrgPositionView[]>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_org_positions")
      .select("id, period_id, code, title, parent_position_id, division_id, sort_order")
      .order("sort_order", { ascending: true });
    if (error) return { status: "error", message: "Unable to load organization structure." };
    return { status: "ok", data: (data ?? []) as PublicOrgPositionView[] };
  } catch {
    return { status: "error", message: "Unable to load organization structure." };
  }
}

export async function fetchPublicDivisionBySlug(slug: string): Promise<PublicQueryResult<PublicDivisionView | null>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_divisions")
      .select("id, slug, code, name, tagline, description, responsibilities, expertise, sort_order")
      .eq("slug", slug)
      .maybeSingle();
    if (error) return { status: "error", message: "Unable to load division." };
    return { status: "ok", data: (data as PublicDivisionView | null) ?? null };
  } catch {
    return { status: "error", message: "Unable to load division." };
  }
}

export async function fetchPublicEventBySlug(slug: string): Promise<PublicQueryResult<PublicEventView | null>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_events")
      .select("id, slug, title, description, type, location, is_online, starts_at, ends_at, status, division_id")
      .eq("slug", slug)
      .maybeSingle();
    if (error) return { status: "error", message: "Unable to load activity." };
    return { status: "ok", data: (data as PublicEventView | null) ?? null };
  } catch {
    return { status: "error", message: "Unable to load activity." };
  }
}

export async function fetchPublicNewsBySlug(slug: string): Promise<PublicQueryResult<PublicNewsView | null>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_news")
      .select("id, slug, title, excerpt, body, category, featured, published_at, created_at")
      .eq("slug", slug)
      .maybeSingle();
    if (error) return { status: "error", message: "Unable to load news article." };
    return { status: "ok", data: (data as PublicNewsView | null) ?? null };
  } catch {
    return { status: "error", message: "Unable to load news article." };
  }
}

export async function fetchPublicAchievementBySlug(
  slug: string
): Promise<PublicQueryResult<PublicAchievementView | null>> {
  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("public_achievements")
      .select("id, slug, title, competition_name, category, level, result, year, team_name, division_id, description")
      .eq("slug", slug)
      .maybeSingle();
    if (error) return { status: "error", message: "Unable to load achievement." };
    return { status: "ok", data: (data as PublicAchievementView | null) ?? null };
  } catch {
    return { status: "error", message: "Unable to load achievement." };
  }
}
