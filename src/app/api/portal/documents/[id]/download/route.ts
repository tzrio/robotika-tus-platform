import { NextResponse } from "next/server";
import { getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "Invalid document identifier." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    // Authenticated client: PostgreSQL RLS `documents_select` enforces visibility & restricted access.
    const supabase = await createSupabaseServerClient();
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .select("id, visibility, files(bucket, storage_path, file_name)")
      .eq("id", id)
      .maybeSingle();

    if (docError || !doc) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (doc.visibility === "restricted") {
      const restrictedRpc = await supabase.rpc("auth_can_read_restricted_documents");
      const canReadRestricted =
        !restrictedRpc?.error && typeof restrictedRpc?.data === "boolean"
          ? restrictedRpc.data
          : false;
      if (!canReadRestricted) {
        return NextResponse.json(
          { error: "Access denied for restricted document." },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const fileRow = Array.isArray(doc.files) ? doc.files[0] : doc.files;
    if (!fileRow?.bucket || !fileRow?.storage_path) {
      return NextResponse.json(
        { error: "Document file metadata is unavailable." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { data: signed, error: signError } = await supabase.storage
      .from(fileRow.bucket)
      .createSignedUrl(fileRow.storage_path, 60);

    if (signError || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Unable to generate signed download URL." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { url: signed.signedUrl, fileName: fileRow.file_name, expiresIn: 60 },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to process document download." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
