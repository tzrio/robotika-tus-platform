"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionFeedback } from "../events/actions";

const EDITABLE_SETTING_KEYS = [
  "organization_code",
  "timezone",
  "letter_number_format",
  "letter_approver_position_codes",
  "document_upload_config",
] as const;

type EditableSettingKey = (typeof EDITABLE_SETTING_KEYS)[number];

const APPROVED_APPROVER_CODES = new Set(["CHAIR", "VICE_CHAIR"]);
const ALLOWED_DOC_EXTENSIONS = new Set(["jpg", "jpeg", "png", "pdf", "ppt", "pptx"]);
const ORG_CODE_REGEX = /^[A-Z0-9][A-Z0-9-]{1,31}$/;

function isValidIanaTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function updateOrganizationSettingAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("settings.update"))) {
    return { status: "error", message: "Access denied: settings.update permission is required." };
  }

  const key = String(formData.get("key") ?? "").trim() as EditableSettingKey;
  const rawValue = String(formData.get("value") ?? "").trim();

  if (!EDITABLE_SETTING_KEYS.includes(key)) {
    return { status: "error", message: "Unsupported or non-editable configuration key." };
  }

  let parsedValue: unknown;

  if (key === "organization_code") {
    if (!ORG_CODE_REGEX.test(rawValue)) {
      return { status: "error", message: "organization_code must be 2–32 uppercase letters, digits, or hyphens." };
    }
    parsedValue = rawValue;
  } else if (key === "timezone") {
    if (!isValidIanaTimeZone(rawValue)) {
      return { status: "error", message: "Invalid IANA timezone identifier." };
    }
    parsedValue = rawValue;
  } else if (key === "letter_number_format") {
    if (rawValue.length < 5 || rawValue.length > 120) {
      return { status: "error", message: "Letter number format must be between 5 and 120 characters." };
    }
    if (!rawValue.includes("{seq}") || !rawValue.includes("{year}")) {
      return { status: "error", message: "Letter number format must include {seq} and {year} placeholders." };
    }
    const stripped = rawValue.replace(/\{(code|category|numeric_code|num|seq|org|month|year|suffix)\}/g, "");
    if (/\{[^}]*\}/.test(stripped)) {
      return { status: "error", message: "Letter number format contains unsupported placeholder(s)." };
    }
    parsedValue = rawValue;
  } else if (key === "letter_approver_position_codes") {
    const codes = rawValue
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    const uniqueCodes = Array.from(new Set(codes));
    if (codes.length === 0 || codes.length > 2 || uniqueCodes.length !== codes.length) {
      return { status: "error", message: "Provide 1 or 2 unique approved approver position codes." };
    }
    if (uniqueCodes.some((c) => !APPROVED_APPROVER_CODES.has(c))) {
      return {
        status: "error",
        message: "Only Chairperson (CHAIR) and Vice Chairperson (VICE_CHAIR) position codes are permitted.",
      };
    }
    parsedValue = uniqueCodes;
  } else if (key === "document_upload_config") {
    try {
      const obj = JSON.parse(rawValue) as { allowedFormats?: unknown; maxSizeMb?: unknown; pptxAllowed?: unknown };
      if (!Array.isArray(obj.allowedFormats) || obj.allowedFormats.length === 0) {
        return { status: "error", message: "allowedFormats must be a non-empty array." };
      }
      if (typeof obj.pptxAllowed !== "boolean") {
        return { status: "error", message: "pptxAllowed must be a strict boolean (true or false)." };
      }
      const normalizedFormats = Array.from(
        new Set(obj.allowedFormats.map((f) => String(f).toLowerCase().trim()).filter(Boolean))
      );
      if (normalizedFormats.length === 0 || normalizedFormats.some((f) => !ALLOWED_DOC_EXTENSIONS.has(f))) {
        return { status: "error", message: "allowedFormats contains unsupported file extension(s)." };
      }
      if (normalizedFormats.includes("pptx") && !obj.pptxAllowed) {
        return { status: "error", message: "Cannot include pptx in allowedFormats while pptxAllowed is false." };
      }
      const maxSize = Number(obj.maxSizeMb);
      if (!Number.isFinite(maxSize) || maxSize <= 0 || maxSize > 500) {
        return { status: "error", message: "maxSizeMb must be between 1 and 500." };
      }
      parsedValue = {
        allowedFormats: normalizedFormats,
        maxSizeMb: maxSize,
        pptxAllowed: obj.pptxAllowed,
      };
    } catch {
      return { status: "error", message: "Invalid JSON for document_upload_config." };
    }
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("organization_settings")
      .upsert({ key, value: parsedValue }, { onConflict: "key" });

    if (error) {
      return { status: "error", message: "Unable to save organization setting." };
    }

    revalidatePath("/portal/settings");
    revalidatePath("/portal/letters");
    return { status: "ok", message: `Setting "${key}" updated and audited.` };
  } catch {
    return { status: "error", message: "Unable to save organization setting." };
  }
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createOrganizationPeriodAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("settings.update"))) {
    return { status: "error", message: "Access denied: settings.update permission is required." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const startsOn = String(formData.get("startsOn") ?? "").trim();
  const endsOn = String(formData.get("endsOn") ?? "").trim();

  if (!name || name.length > 80 || !DATE_REGEX.test(startsOn) || !DATE_REGEX.test(endsOn) || startsOn >= endsOn) {
    return { status: "error", message: "Provide a valid period name and start/end dates (startsOn < endsOn)." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("organization_periods").insert({
      name,
      starts_on: startsOn,
      ends_on: endsOn,
      status: "planned",
      is_current: false,
    });

    if (error) {
      return { status: "error", message: "Unable to create organization period. Name may already exist." };
    }

    revalidatePath("/portal/settings");
    revalidatePath("/portal");
    return { status: "ok", message: `Period "${name}" created (planned). Activate it when ready.` };
  } catch {
    return { status: "error", message: "Unable to create organization period." };
  }
}

export async function activateOrganizationPeriodAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("settings.update"))) {
    return { status: "error", message: "Access denied: settings.update permission is required." };
  }

  const periodId = String(formData.get("periodId") ?? "").trim();
  if (!UUID_REGEX.test(periodId)) {
    return { status: "error", message: "Invalid organization period identifier." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("rpc_activate_period", { p_period_id: periodId });

    if (error) {
      return { status: "error", message: "Unable to activate organization period." };
    }

    revalidatePath("/portal/settings");
    revalidatePath("/portal");
    return { status: "ok", message: "Active organization period updated atomically." };
  } catch {
    return { status: "error", message: "Unable to activate organization period." };
  }
}

export async function updateOrganizationPeriodAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("settings.update"))) {
    return { status: "error", message: "Access denied: settings.update permission is required." };
  }

  const periodId = String(formData.get("periodId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const startsOn = String(formData.get("startsOn") ?? "").trim();
  const endsOn = String(formData.get("endsOn") ?? "").trim();

  if (
    !UUID_REGEX.test(periodId) ||
    !name ||
    name.length > 80 ||
    !DATE_REGEX.test(startsOn) ||
    !DATE_REGEX.test(endsOn) ||
    startsOn >= endsOn
  ) {
    return { status: "error", message: "Provide a valid period ID, name, and start/end dates (startsOn < endsOn)." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("organization_periods")
      .update({ name, starts_on: startsOn, ends_on: endsOn })
      .eq("id", periodId);

    if (error) {
      return { status: "error", message: "Unable to update organization period." };
    }

    revalidatePath("/portal/settings");
    revalidatePath("/portal");
    return { status: "ok", message: `Period "${name}" updated.` };
  } catch {
    return { status: "error", message: "Unable to update organization period." };
  }
}
