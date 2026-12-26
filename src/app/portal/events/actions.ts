"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface ActionFeedback {
  status: "idle" | "ok" | "error";
  message: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createEventAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("events.create"))) {
    return { status: "error", message: "Access denied: events.create permission is required." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const type = String(formData.get("type") ?? "workshop").trim();
  const location = String(formData.get("location") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const periodId = String(formData.get("periodId") ?? "").trim();

  if (!title || !location || !startsAt || Number.isNaN(Date.parse(startsAt)) || !UUID_REGEX.test(periodId)) {
    return { status: "error", message: "Please provide valid title, location, start time, and period." };
  }

  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("events").insert({
      period_id: periodId,
      title,
      slug,
      type,
      location,
      starts_at: new Date(startsAt).toISOString(),
      description,
      status: "draft",
      is_public: false,
      is_online: false,
    });

    if (error) {
      return { status: "error", message: "Unable to create event. Check your period scope and permissions." };
    }
    revalidatePath("/portal/events");
    return { status: "ok", message: `Event "${title}" created as draft.` };
  } catch {
    return { status: "error", message: "Unable to create event." };
  }
}
