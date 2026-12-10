import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sanitizeUserText } from "@/lib/security";

export const dynamic = "force-dynamic";

const BIZ_SLUG = "__business__";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Simple honeypot trap for automated spam bots
    if (body?.companyWebsiteHp && String(body.companyWebsiteHp).trim().length > 0) {
      return NextResponse.json({ success: true, referenceId: "BIZ-OK" });
    }

    const inquiryType = sanitizeUserText(String(body?.inquiryType || "partner"), 60);
    const category = sanitizeUserText(String(body?.category || "admissions"), 80);
    const companyName = sanitizeUserText(String(body?.companyName || ""), 120);
    const contactName = sanitizeUserText(String(body?.contactName || ""), 80);
    const email = sanitizeUserText(String(body?.email || ""), 140);
    const phoneOrMessenger = sanitizeUserText(String(body?.phoneOrMessenger || ""), 120);
    const website = sanitizeUserText(String(body?.website || ""), 220);
    const budgetRange = sanitizeUserText(String(body?.budgetRange || ""), 80);
    const targetCountries = Array.isArray(body?.targetCountries)
      ? body.targetCountries
          .slice(0, 10)
          .map((c: unknown) => sanitizeUserText(String(c), 40))
          .filter(Boolean)
      : [];
    const message = sanitizeUserText(String(body?.message || ""), 2000);

    if (!companyName || !contactName || !email || !email.includes("@")) {
      return NextResponse.json(
        {
          success: false,
          error: "회사/기관명, 담당자명, 올바른 이메일을 입력해 주세요.",
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const refId = `BIZ-${Date.now().toString(36).toUpperCase()}`;
    const payload = {
      id: refId,
      inquiryType,
      category,
      companyName,
      contactName,
      email,
      phoneOrMessenger,
      website,
      budgetRange,
      targetCountries,
      message,
      countryHeader: request.headers.get("x-vercel-ip-country") || "UNKNOWN",
      createdAt: nowIso,
      status: "new",
    };

    let savedToSupabase = false;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("university_posts").insert({
        id: refId,
        university_slug: BIZ_SLUG,
        board: "free",
        author: `${companyName} (${contactName})`.slice(0, 120),
        title: `[${inquiryType} / ${category}] ${companyName}`.slice(0, 180),
        content: message || null,
        tag: "partner_inquiry",
        likes: 0,
        created_at: nowIso,
        payload,
      });
      if (!error) {
        savedToSupabase = true;
      } else {
        console.error("[API /partners/inquiry] Supabase insert error:", error.message);
      }
    }

    return NextResponse.json({
      success: true,
      referenceId: refId,
      savedToSupabase,
      createdAt: nowIso,
    });
  } catch (err) {
    console.error("[API /partners/inquiry] Error:", err);
    return NextResponse.json(
      { success: false, error: "문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const secret =
    process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "";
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
    .eq("university_slug", BIZ_SLUG)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    total: (data || []).length,
    inquiries: data || [],
  });
}
