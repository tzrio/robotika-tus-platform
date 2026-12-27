"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  borrowInventoryItemViaRpc,
  returnInventoryItemViaRpc,
} from "@/lib/supabase/repositories/administration-rms";

export interface InventoryActionState {
  status: "idle" | "ok" | "error";
  message: string;
}

export async function borrowInventoryAction(
  _prevState: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const itemId = String(formData.get("itemId") ?? "").trim();
  const borrowerMemberId = String(formData.get("borrowerMemberId") ?? "").trim();
  const quantity = Number(formData.get("quantity") ?? "0");
  const purpose = String(formData.get("purpose") ?? "").trim();
  const dueAt = String(formData.get("dueAt") ?? "").trim();

  const res = await borrowInventoryItemViaRpc({
    itemId,
    quantity,
    borrowerMemberId,
    purpose,
    dueAt,
  });

  if (res.status === "forbidden") {
    return { status: "error", message: "Access denied: inventory.update permission is required." };
  }
  if (res.status === "error") {
    return { status: "error", message: res.message };
  }

  revalidatePath("/portal/inventory");
  return { status: "ok", message: `Loan recorded successfully (ID: ${res.data.loanId}).` };
}

export async function returnInventoryAction(
  _prevState: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const loanId = String(formData.get("loanId") ?? "").trim();
  const rawCondition = String(formData.get("conditionOnReturn") ?? "available").trim();
  const conditionOnReturn =
    rawCondition === "damaged" || rawCondition === "under_maintenance" ? rawCondition : "available";

  const res = await returnInventoryItemViaRpc({
    loanId,
    conditionOnReturn,
  });

  if (res.status === "forbidden") {
    return { status: "error", message: "Access denied: inventory.update permission is required." };
  }
  if (res.status === "error") {
    return { status: "error", message: res.message };
  }

  revalidatePath("/portal/inventory");
  return { status: "ok", message: `Loan ${res.data.loanId} marked as ${res.data.status}.` };
}

const ITEM_CODE_REGEX = /^[A-Z0-9-]{2,32}$/;

export async function createInventoryItemAction(
  _prevState: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("inventory.create"))) {
    return { status: "error", message: "Access denied: inventory.create permission is required." };
  }

  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const quantityTotal = Number(formData.get("quantityTotal") ?? "0");

  if (
    !ITEM_CODE_REGEX.test(code) ||
    !name ||
    name.length > 120 ||
    !category ||
    !location ||
    !Number.isInteger(quantityTotal) ||
    quantityTotal < 1
  ) {
    return {
      status: "error",
      message: "Provide valid item code (2–32 uppercase chars), name, category, location, and quantity (>= 1).",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("inventory_items").insert({
      code,
      name,
      category,
      location,
      quantity_total: quantityTotal,
      quantity_available: quantityTotal,
      condition: "available",
    });

    if (error) {
      return { status: "error", message: "Unable to create inventory item. Code may already exist." };
    }

    revalidatePath("/portal/inventory");
    return { status: "ok", message: `Inventory item "${name}" (${code}) added.` };
  } catch {
    return { status: "error", message: "Unable to create inventory item." };
  }
}
