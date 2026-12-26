"use server";

import { revalidatePath } from "next/cache";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionFeedback } from "../events/actions";

export async function createKnowledgeArticleAction(
  _prev: ActionFeedback,
  formData: FormData
): Promise<ActionFeedback> {
  if (isPreviewReadOnlyEnvironment()) {
    return { status: "error", message: PREVIEW_READ_ONLY_ERROR_MESSAGE };
  }

  const session = await getVerifiedServerSession();
  if (!session || !(await checkServerPermission("knowledge.create"))) {
    return { status: "error", message: "Access denied: knowledge.create permission is required." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();

  if (!title || !category || !summary || !content) {
    return { status: "error", message: "Title, category, summary, and content are required." };
  }

  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;

  try {
    const supabase = await createSupabaseServerClient();
    // author_id strictly from verified server session; RLS enforces knowledge.create + author_id = auth.uid().
    const { error } = await supabase.from("knowledge_articles").insert({
      slug,
      title,
      category,
      summary,
      content,
      author_id: session.userId,
      status: "draft",
      tags: [],
    });

    if (error) {
      return { status: "error", message: "Unable to create knowledge article." };
    }
    revalidatePath("/portal/knowledge");
    return { status: "ok", message: `Article "${title}" saved as draft.` };
  } catch {
    return { status: "error", message: "Unable to create knowledge article." };
  }
}
