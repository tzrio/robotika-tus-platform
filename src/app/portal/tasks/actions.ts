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
const VALID_TASK_STATUSES = [
  "not_started",
  "in_progress",
  "submitted",
  "under_review",
  "revision_required",
  "completed",
] as const;

export async function updateTaskStatusAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("tasks.update"))) {
    return { status: "error", message: "Access denied: tasks.update permission is required." };
  }

  const taskId = String(formData.get("taskId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!UUID_REGEX.test(taskId) || !VALID_TASK_STATUSES.includes(status as (typeof VALID_TASK_STATUSES)[number])) {
    return { status: "error", message: "Valid task ID and status are required." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("tasks").update({ status }).eq("id", taskId);
    if (error) {
      return { status: "error", message: "Unable to update task status." };
    }
    revalidatePath("/portal/tasks");
    return { status: "ok", message: `Task status updated to ${status}.` };
  } catch {
    return { status: "error", message: "Unable to update task status." };
  }
}
