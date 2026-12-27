"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionFeedback } from "../events/actions";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POS_CODE_REGEX = /^[A-Z0-9_]{2,32}$/;

const OFFICIAL_POSITIONS = [
  { code: "CHAIR", title: "Chairperson", sort_order: 1 },
  { code: "VICE_CHAIR", title: "Vice Chairperson", sort_order: 2 },
  { code: "SEC_1", title: "Secretary I", sort_order: 3 },
  { code: "SEC_2", title: "Secretary II", sort_order: 4 },
  { code: "TREAS_1", title: "Treasurer I", sort_order: 5 },
  { code: "TREAS_2", title: "Treasurer II", sort_order: 6 },
  { code: "MGR_COMINFO", title: "Communications & Information Manager", sort_order: 7 },
  { code: "MGR_SW", title: "Software Manager", sort_order: 8 },
  { code: "MGR_MECH", title: "Mechanical Manager", sort_order: 9 },
  { code: "MGR_ELEC", title: "Electrical Manager", sort_order: 10 },
] as const;

export async function createOrgPositionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("structure.create"))) {
    return { status: "error", message: "Access denied: structure.create permission is required." };
  }

  const periodId = String(formData.get("periodId") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const title = String(formData.get("title") ?? "").trim();

  if (!UUID_REGEX.test(periodId) || !POS_CODE_REGEX.test(code) || !title || title.length > 100) {
    return { status: "error", message: "Provide a valid period, position code (A-Z, 0-9, _), and title." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("org_positions").insert({
      period_id: periodId,
      code,
      title,
    });

    if (error) {
      return { status: "error", message: "Unable to create position. Code may already exist for this period." };
    }

    revalidatePath("/portal/structure");
    return { status: "ok", message: `Position "${title}" (${code}) created.` };
  } catch {
    return { status: "error", message: "Unable to create position." };
  }
}

export async function initializeOfficialPositionsAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("structure.create"))) {
    return { status: "error", message: "Access denied: structure.create permission is required." };
  }

  const periodId = String(formData.get("periodId") ?? "").trim();
  if (!UUID_REGEX.test(periodId)) {
    return { status: "error", message: "Select a valid organization period first." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("org_positions").upsert(
      OFFICIAL_POSITIONS.map((p) => ({
        period_id: periodId,
        code: p.code,
        title: p.title,
        sort_order: p.sort_order,
      })),
      { onConflict: "period_id,code", ignoreDuplicates: true }
    );

    if (error) {
      return { status: "error", message: "Unable to initialize official positions." };
    }

    revalidatePath("/portal/structure");
    return { status: "ok", message: "10 official Robotika TUS positions initialized for this period." };
  } catch {
    return { status: "error", message: "Unable to initialize official positions." };
  }
}

export async function updateOrgPositionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("structure.update"))) {
    return { status: "error", message: "Access denied: structure.update permission is required." };
  }

  const positionId = String(formData.get("positionId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const parentIdRaw = String(formData.get("parentPositionId") ?? "").trim();
  const sortOrderRaw = Number(formData.get("sortOrder") ?? "0");
  const sortOrder = Number.isFinite(sortOrderRaw) ? Math.max(0, Math.floor(sortOrderRaw)) : 0;

  if (!UUID_REGEX.test(positionId) || !title || title.length > 100) {
    return { status: "error", message: "Provide a valid position ID and title." };
  }
  if (parentIdRaw && (!UUID_REGEX.test(parentIdRaw) || parentIdRaw === positionId)) {
    return { status: "error", message: "Invalid parent position (cannot reference itself)." };
  }

  try {
    const supabase = await createSupabaseServerClient();

    // Multi-level circular hierarchy & parent existence check
    if (parentIdRaw) {
      const { data: currentPos, error: curErr } = await supabase
        .from("org_positions")
        .select("id, period_id")
        .eq("id", positionId)
        .maybeSingle();

      if (curErr || !currentPos) {
        return { status: "error", message: "Position not found." };
      }

      const { data: periodPositions, error: listErr } = await supabase
        .from("org_positions")
        .select("id, parent_position_id")
        .eq("period_id", currentPos.period_id);

      if (listErr || !periodPositions) {
        return { status: "error", message: "Unable to validate position hierarchy." };
      }

      const parentMap = new Map<string, string | null>(
        periodPositions.map((p) => [p.id as string, (p.parent_position_id as string | null) ?? null])
      );

      if (!parentMap.has(parentIdRaw)) {
        return { status: "error", message: "Selected parent position does not exist in this period." };
      }

      // Walk ancestor chain from parentIdRaw upward; reject if we reach positionId
      let cursor: string | null = parentIdRaw;
      const visited = new Set<string>();
      while (cursor) {
        if (cursor === positionId) {
          return {
            status: "error",
            message: "Circular hierarchy detected: a position cannot report to one of its descendants.",
          };
        }
        if (visited.has(cursor)) break;
        visited.add(cursor);
        cursor = parentMap.get(cursor) ?? null;
      }
    }

    const { error } = await supabase
      .from("org_positions")
      .update({
        title,
        parent_position_id: parentIdRaw || null,
        sort_order: sortOrder,
      })
      .eq("id", positionId);

    if (error) {
      return { status: "error", message: "Unable to update position." };
    }

    revalidatePath("/portal/structure");
    return { status: "ok", message: `Position "${title}" updated.` };
  } catch {
    return { status: "error", message: "Unable to update position." };
  }
}

export async function deleteOrgPositionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("structure.delete"))) {
    return { status: "error", message: "Access denied: structure.delete permission is required." };
  }

  const positionId = String(formData.get("positionId") ?? "").trim();
  if (!UUID_REGEX.test(positionId)) {
    return { status: "error", message: "Invalid position identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("org_positions").delete().eq("id", positionId);

    if (error) {
      return {
        status: "error",
        message:
          error.code === "23503"
            ? "Cannot delete position because it is still referenced by member assignments or child positions."
            : "Unable to delete position.",
      };
    }

    revalidatePath("/portal/structure");
    return { status: "ok", message: "Position deleted." };
  } catch {
    return { status: "error", message: "Unable to delete position." };
  }
}
