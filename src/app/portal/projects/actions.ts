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

export async function createProjectAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("projects.create"))) {
    return { status: "error", message: "Access denied: projects.create permission is required." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const periodId = String(formData.get("periodId") ?? "").trim();
  const leaderMemberId = String(formData.get("leaderMemberId") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "").trim();
  const targetDate = String(formData.get("targetDate") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (
    !name ||
    !category ||
    !UUID_REGEX.test(periodId) ||
    !UUID_REGEX.test(leaderMemberId) ||
    !startDate ||
    !targetDate
  ) {
    return { status: "error", message: "Please provide valid name, category, period, leader, and dates." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("projects").insert({
      period_id: periodId,
      name,
      category,
      leader_member_id: leaderMemberId,
      start_date: startDate,
      target_date: targetDate,
      description,
      status: "planning",
      priority: "medium",
    });

    if (error) {
      return { status: "error", message: "Unable to create project." };
    }
    revalidatePath("/portal/projects");
    return { status: "ok", message: `Project "${name}" created.` };
  } catch {
    return { status: "error", message: "Unable to create project." };
  }
}
