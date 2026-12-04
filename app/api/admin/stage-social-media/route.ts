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
    };
    if (!body.filename || !body.base64) {
      return NextResponse.json({ success: false, error: "Missing filename or base64" }, { status: 400 });
    }

    const safeName = body.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 96);
    const contentType = body.contentType || "application/octet-stream";
    const buf = Buffer.from(body.base64, "base64");

    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
      const { error } = await sb.storage.createBucket(BUCKET_NAME, { public: true });
      if (error && !/already exists/i.test(error.message)) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
    }

    const key = `${Date.now()}-${safeName}`;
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
