import { NextResponse } from "next/server";
import { z } from "zod";
import { isAllowedOrigin } from "@/lib/security/origin";
import {
  isPreviewReadOnlyEnvironment,
  PREVIEW_READ_ONLY_ERROR_MESSAGE,
} from "@/lib/security/preview-guard";
import { checkDistributedRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

// Client never supplies or controls batchId; active open batch is resolved server-side.
const recruitmentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nim: z.string().trim().min(4).max(32),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(32),
  studyProgram: z.string().trim().min(2).max(120),
  intakeYear: z.number().int().min(2015).max(2100),
  preferredDivisionId: z.string().uuid(),
  secondChoiceDivisionId: z.string().uuid().nullable().optional(),
  website: z.string().max(0).optional(), // Honeypot field: must remain empty
});

export async function POST(request: Request) {
  if (isPreviewReadOnlyEnvironment()) {
    return NextResponse.json({ error: PREVIEW_READ_ONLY_ERROR_MESSAGE }, { status: 403 });
  }
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const limit = await checkDistributedRateLimit(`public-recruitment:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    if (limit.backend === "redis_unavailable") {
      return NextResponse.json(
        { error: "Service temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = recruitmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();

    // Server-side authoritative lookup of the single currently OPEN recruitment batch
    // Fails closed if 0 batches are open OR if >1 open batch exists (ambiguous state).
    const { data: openBatches, error: batchError } = await admin
      .from("public_recruitment_batches")
      .select("id, status, opens_at, closes_at")
      .eq("status", "open")
      .limit(2);

    if (batchError || !openBatches || openBatches.length === 0) {
      return NextResponse.json(
        { error: "Recruitment registration is not currently open." },
        { status: 409 }
      );
    }

    if (openBatches.length > 1) {
      return NextResponse.json(
        { error: "Recruitment registration is temporarily unavailable." },
        { status: 503 }
      );
    }

    const openBatch = openBatches[0];

    // Enforce server-side schedule window: opens_at <= now < closes_at
    if (!openBatch.opens_at || !openBatch.closes_at) {
      return NextResponse.json(
        { error: "Recruitment registration schedule is not configured yet." },
        { status: 409 }
      );
    }

    const nowMs = Date.now();
    const opensMs = Date.parse(openBatch.opens_at);
    const closesMs = Date.parse(openBatch.closes_at);
    if (Number.isNaN(opensMs) || Number.isNaN(closesMs) || nowMs < opensMs) {
      return NextResponse.json(
        { error: "Recruitment registration has not opened yet." },
        { status: 409 }
      );
    }
    if (nowMs >= closesMs) {
      return NextResponse.json(
        { error: "Recruitment registration has closed." },
        { status: 409 }
      );
    }

    // Validate preferred & optional second-choice divisions against active public_divisions
    if (
      parsed.data.secondChoiceDivisionId &&
      parsed.data.secondChoiceDivisionId === parsed.data.preferredDivisionId
    ) {
      return NextResponse.json(
        { error: "Second choice division must differ from preferred division." },
        { status: 400 }
      );
    }

    const requestedDivIds = parsed.data.secondChoiceDivisionId
      ? [parsed.data.preferredDivisionId, parsed.data.secondChoiceDivisionId]
      : [parsed.data.preferredDivisionId];

    const { data: validDivs, error: divError } = await admin
      .from("public_divisions")
      .select("id")
      .in("id", requestedDivIds);

    if (divError || !validDivs || validDivs.length !== requestedDivIds.length) {
      return NextResponse.json(
        { error: "Selected division is not available for recruitment." },
        { status: 400 }
      );
    }

    const { data, error } = await admin.rpc("rpc_public_register_applicant", {
      p_batch_id: openBatch.id,
      p_full_name: parsed.data.fullName,
      p_nim: parsed.data.nim,
      p_email: parsed.data.email,
      p_phone: parsed.data.phone,
      p_study_program: parsed.data.studyProgram,
      p_intake_year: parsed.data.intakeYear,
      p_preferred_division_id: parsed.data.preferredDivisionId,
      p_second_choice_division_id: parsed.data.secondChoiceDivisionId ?? null,
    });

    if (error) {
      const status = error.code === "23505" ? 409 : 400;
      return NextResponse.json(
        {
          error:
            status === 409
              ? "An application with this NIM already exists for the current batch."
              : "Unable to process registration. Please verify your details.",
        },
        { status }
      );
    }

    return NextResponse.json({ id: data, status: "registered" }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Registration service is currently unavailable." },
      { status: 503 }
    );
  }
}
