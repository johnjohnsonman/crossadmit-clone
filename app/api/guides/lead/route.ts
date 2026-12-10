import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sanitizeUserText } from "@/lib/security";

export const dynamic = "force-dynamic";

const LEAD_SLUG = "__student_leads__";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Honeypot anti-bot field
    if (body?.websiteHp && String(body.websiteHp).trim().length > 0) {
      return NextResponse.json({ success: true, referenceId: "LEAD-OK" });
    }

    const need = sanitizeUserText(String(body?.need || "admissions"), 60);
    const intake = sanitizeUserText(String(body?.intake || "2026 Fall"), 60);
    const contact = sanitizeUserText(String(body?.contact || ""), 160);
    const name = sanitizeUserText(String(body?.name || ""), 80);
    const targetUni = sanitizeUserText(String(body?.targetUni || ""), 120);
    const lang = sanitizeUserText(String(body?.lang || "ko"), 12);
    const sourcePath = sanitizeUserText(String(body?.sourcePath || "/guides"), 120);

    if (!contact || contact.length < 3) {
      return NextResponse.json(
        {
          success: false,
          error: "Please enter your email or messenger ID (Kakao / WeChat / WhatsApp / Zalo).",
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const refId = `LEAD-${Date.now().toString(36).toUpperCase()}`;
    const payload = {
      id: refId,
      leadType: "student_concierge",
      need,
      intake,
      contact,
      name: name || "Student",
      targetUni,
      lang,
      sourcePath,
      countryHeader: request.headers.get("x-vercel-ip-country") || "UNKNOWN",
      createdAt: nowIso,
      status: "new",
    };

    let savedToSupabase = false;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("university_posts").insert({
        id: refId,
        university_slug: LEAD_SLUG,
        board: "free",
        author: `${name || "Student"} (${lang.toUpperCase()})`.slice(0, 120),
        title: `[${need} · ${intake}] ${targetUni || contact}`.slice(0, 180),
        content: `Contact: ${contact}${targetUni ? ` | Target: ${targetUni}` : ""}`,
        tag: "student_lead",
        likes: 0,
        created_at: nowIso,
        payload,
      });
      if (!error) {
        savedToSupabase = true;
      } else {
        console.error("[API /guides/lead] Supabase insert error:", error.message);
      }
    }

    return NextResponse.json({
      success: true,
      referenceId: refId,
      savedToSupabase,
      createdAt: nowIso,
    });
  } catch (err) {
    console.error("[API /guides/lead] Error:", err);
    return NextResponse.json(
      { success: false, error: "Temporary server error. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const secret = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "";
  const provided = request.headers.get("x-admin-secret") || "";
  if (!secret || provided !== secret) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ success: false, error: "Supabase not configured" }, { status: 500 });
  }

  const { data, error } = await sb
    .from("university_posts")
    .select("id, author, title, created_at, payload")
    .eq("university_slug", LEAD_SLUG)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, count: data?.length || 0, leads: data || [] });
}
