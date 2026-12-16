import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sanitizeUserText } from "@/lib/security";

export const dynamic = "force-dynamic";

const AFFILIATE_SLUG = "__affiliate_clicks__";

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown> = {};
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    } else {
      const text = await request.text().catch(() => "");
      if (text) {
        try {
          body = JSON.parse(text) as Record<string, unknown>;
        } catch {
          body = {};
        }
      }
    }

    const partnerId = sanitizeUserText(String(body.partnerId || ""), 40).toLowerCase();
    const context = sanitizeUserText(String(body.context || "global"), 40);
    const sourcePath = sanitizeUserText(String(body.sourcePath || "/"), 160);
    const lang = sanitizeUserText(String(body.lang || "en"), 12);

    if (!partnerId) {
      return NextResponse.json({ ok: false, error: "partnerId required" }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const nowIso = new Date().toISOString();
      const id = `AFF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      await sb.from("university_posts").insert({
        id,
        university_slug: AFFILIATE_SLUG,
        board: "free",
        author: partnerId,
        title: `[AFF] ${partnerId} · ${context} · ${sourcePath}`.slice(0, 180),
        content: `partner=${partnerId} context=${context} lang=${lang}`,
        tag: "affiliate_click",
        likes: 0,
        created_at: nowIso,
        payload: {
          partnerId,
          context,
          sourcePath,
          lang,
          country: request.headers.get("x-vercel-ip-country") || "UNKNOWN",
          createdAt: nowIso,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
