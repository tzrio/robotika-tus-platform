"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionFeedback } from "../events/actions";

const CODE_REGEX = /^[A-Z0-9-]{2,16}$/;
const SLUG_REGEX = /^[a-z0-9-]{2,48}$/;

const OFFICIAL_FOUR_DIVISIONS = [
  {
    slug: "software",
    code: "SW",
    name: "Software",
    tagline: "Autonomous navigation, control software & perception",
    description: "Software engineering division for Robotika TUS.",
    sort_order: 1,
  },
  {
    slug: "mechanical",
    code: "MECH",
    name: "Mechanical",
    tagline: "CAD, fabrication & robotic chassis design",
    description: "Mechanical engineering division for Robotika TUS.",
    sort_order: 2,
  },
  {
    slug: "electrical",
    code: "ELEC",
    name: "Electrical",
    tagline: "PCB design, power systems & embedded hardware",
    description: "Electrical engineering division for Robotika TUS.",
    sort_order: 3,
  },
  {
    slug: "kominfo",
    code: "KOMINFO",
    name: "Kominfo",
    tagline: "Communications, documentation & public information",
    description: "Communications & Information division for Robotika TUS.",
    sort_order: 4,
  },
] as const;

export async function createDivisionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("divisions.create"))) {
    return { status: "error", message: "Access denied: divisions.create permission is required." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const slug = String(formData.get("slug") ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).trim();
  const tagline = String(formData.get("tagline") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!name || !CODE_REGEX.test(code) || !SLUG_REGEX.test(slug)) {
    return { status: "error", message: "Provide a valid division name, code (2–16 uppercase chars), and slug." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("divisions").insert({
      slug,
      code,
      name,
      tagline,
      description,
      is_active: true,
    });

    if (error) {
      return { status: "error", message: "Unable to create division. Code or slug may already exist." };
    }

    revalidatePath("/portal/divisions");
    revalidatePath("/divisions");
    return { status: "ok", message: `Division "${name}" (${code}) created.` };
  } catch {
    return { status: "error", message: "Unable to create division." };
  }
}

export async function initializeOfficialDivisionsAction(): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("divisions.create"))) {
    return { status: "error", message: "Access denied: divisions.create permission is required." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("divisions").upsert(
      OFFICIAL_FOUR_DIVISIONS.map((d) => ({ ...d, is_active: true })),
      { onConflict: "slug", ignoreDuplicates: true }
    );

    if (error) {
      return { status: "error", message: "Unable to initialize official divisions." };
    }

    revalidatePath("/portal/divisions");
    revalidatePath("/divisions");
    return { status: "ok", message: "4 official divisions (Software, Mechanical, Electrical, Kominfo) initialized." };
  } catch {
    return { status: "error", message: "Unable to initialize official divisions." };
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function updateDivisionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("divisions.update"))) {
    return { status: "error", message: "Access denied: divisions.update permission is required." };
  }

  const divisionId = String(formData.get("divisionId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const tagline = String(formData.get("tagline") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const isActiveRaw = String(formData.get("isActive") ?? "true").trim();
  const isActive = isActiveRaw === "true";

  if (!UUID_REGEX.test(divisionId) || !name || name.length > 80) {
    return { status: "error", message: "Provide a valid division ID and name." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("divisions")
      .update({ name, tagline, description, is_active: isActive })
      .eq("id", divisionId);

    if (error) {
      return { status: "error", message: "Unable to update division. Check your division scope and permissions." };
    }

    revalidatePath("/portal/divisions");
    revalidatePath("/divisions");
    return { status: "ok", message: `Division "${name}" updated.` };
  } catch {
    return { status: "error", message: "Unable to update division." };
  }
}

export async function deleteDivisionAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("settings.update"))) {
    return { status: "error", message: "Access denied: settings.update permission is required to delete a division." };
  }

  const divisionId = String(formData.get("divisionId") ?? "").trim();
  if (!UUID_REGEX.test(divisionId)) {
    return { status: "error", message: "Invalid division identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("divisions").delete().eq("id", divisionId);

    if (error) {
      return {
        status: "error",
        message:
          error.code === "23503"
            ? "Cannot delete division because it is still referenced by members, positions, or records. Deactivate it instead."
            : "Unable to delete division.",
      };
    }

    revalidatePath("/portal/divisions");
    revalidatePath("/divisions");
    return { status: "ok", message: "Division deleted." };
  } catch {
    return { status: "error", message: "Unable to delete division." };
  }
}
