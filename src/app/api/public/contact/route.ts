import { NextResponse } from "next/server";
import { z } from "zod";
import { isAllowedOrigin } from "@/lib/security/origin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  organization: z.string().trim().max(160).optional().default(""),
  topic: z.enum(["general", "collaboration", "sponsorship", "recruitment", "other"]),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(0).optional(), // Honeypot field: must remain empty
});

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public-contact:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("rpc_public_submit_contact", {
      p_full_name: parsed.data.fullName,
      p_email: parsed.data.email,
      p_organization: parsed.data.organization,
      p_topic: parsed.data.topic,
      p_message: parsed.data.message,
    });

    if (error) {
      return NextResponse.json(
        { error: "Unable to submit contact inquiry at this time." },
        { status: 500 }
      );
    }

    return NextResponse.json({ id: data, status: "received" }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Contact service is currently unavailable." },
      { status: 503 }
    );
  }
}
