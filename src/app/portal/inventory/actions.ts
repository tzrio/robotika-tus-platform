"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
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
