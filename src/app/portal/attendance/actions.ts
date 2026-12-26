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
const VALID_STATUSES = ["present", "late", "excused", "absent", "online_exception"] as const;

export async function recordAttendanceAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("attendance.create"))) {
    return { status: "error", message: "Access denied: attendance.create permission is required." };
  }

  const eventId = String(formData.get("eventId") ?? "").trim();
  const memberId = String(formData.get("memberId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();

  if (!UUID_REGEX.test(eventId) || !UUID_REGEX.test(memberId) || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    return { status: "error", message: "Valid event ID, member ID, and attendance status are required." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    // Actor identity strictly from verified server session; RLS enforces division scope.
    const { error } = await supabase.from("attendance_records").insert({
      event_id: eventId,
      member_id: memberId,
      status,
      note: note || null,
      checked_in_at: new Date().toISOString(),
      recorded_by: session.userId,
    });

    if (error) {
      return { status: "error", message: "Unable to record attendance. Ensure member is within your RLS division scope." };
    }
    revalidatePath("/portal/attendance");
    return { status: "ok", message: "Attendance recorded successfully." };
  } catch {
    return { status: "error", message: "Unable to record attendance." };
  }
}
