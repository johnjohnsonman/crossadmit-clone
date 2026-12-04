import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const BUCKET_NAME = "crossadmit-social";

function isAuthorized(request: Request): boolean {
  const expected = (process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "").trim();
  if (!expected) return false;
  const provided = (request.headers.get("x-admin-secret") || "").trim();
  return Boolean(provided) && provided === expected;
}

export async function POST(request: Request) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const sb = getSupabaseAdmin();
    if (!sb) {
      return NextResponse.json({ success: false, error: "Supabase admin not configured" }, { status: 500 });
    }

    const body = (await request.json()) as {
      filename?: string;
      contentType?: string;
      base64?: string;
      signedUpload?: boolean;
    };
    if (!body.filename) {
      return NextResponse.json({ success: false, error: "Missing filename" }, { status: 400 });
    }

    const safeName = body.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 96);
    const contentType = body.contentType || "application/octet-stream";

    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
      const { error } = await sb.storage.createBucket(BUCKET_NAME, { public: true });
      if (error && !/already exists/i.test(error.message)) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
    }

    const key = `${Date.now()}-${safeName}`;

    // Mode 1: Signed direct upload URL (supports 50MB+ Reels MP4s without Vercel 4.5MB body cap!)
    if (body.signedUpload || !body.base64) {
      const { data: signed, error: signErr } = await sb.storage
        .from(BUCKET_NAME)
        .createSignedUploadUrl(key);
      if (signErr || !signed?.signedUrl) {
        return NextResponse.json(
          { success: false, error: signErr?.message || "Failed to sign upload URL" },
          { status: 500 }
        );
      }
      const { data: pub } = sb.storage.from(BUCKET_NAME).getPublicUrl(key);
      return NextResponse.json({
        success: true,
        signedUrl: signed.signedUrl,
        token: signed.token,
        publicUrl: pub.publicUrl,
        key,
      });
    }

    // Mode 2: Small inline base64 upload
    const buf = Buffer.from(body.base64, "base64");
    const { error: upErr } = await sb.storage.from(BUCKET_NAME).upload(key, buf, {
      contentType,
      upsert: true,
    });
    if (upErr) {
      return NextResponse.json({ success: false, error: upErr.message }, { status: 500 });
    }

    const { data } = sb.storage.from(BUCKET_NAME).getPublicUrl(key);
    return NextResponse.json({ success: true, publicUrl: data.publicUrl, key, bytes: buf.length });
  } catch (err) {
    console.error("[POST /api/admin/stage-social-media]", err);
    return NextResponse.json({ success: false, error: "Stage failed" }, { status: 500 });
  }
}
