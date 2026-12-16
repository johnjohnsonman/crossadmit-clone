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

    // Optional Resend instant welcome email when RESEND_API_KEY is configured and contact is an email
    let emailSent = false;
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      try {
        const isKo = lang === "ko";
        const fromAddr = process.env.RESEND_FROM_EMAIL || "CrossAdmit <hello@crossadmit.com>";
        const subject = isKo
          ? "[CrossAdmit] 2026 입시 · 한국 유학 스타터킷 PDF 및 안내"
          : "[CrossAdmit] Your 2026 Admissions & Study-in-Korea Starter Kit PDF";
        const html = isKo
          ? `<div style="font-family:sans-serif;max-width:560px;line-height:1.6;color:#111">
              <h2 style="margin:0 0 12px">CrossAdmit 2026 스타터킷이 도착했습니다</h2>
              <p>안녕하세요${name ? ` ${name}님` : ""}, CrossAdmit에 신청해 주신 자료를 보내드립니다.</p>
              <p><a href="https://www.crossadmit.com/resources/Study-in-Korea-2026-Starter-Kit.pdf" style="display:inline-block;background:#18181B;color:#FDE047;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700">2026 유학 · 입시 스타터킷 PDF 다운로드 →</a></p>
              <hr style="border:none;border-top:1px solid #e5e5e5;margin:20px 0"/>
              <p style="font-size:13px;color:#555">83,577건 전체 실제 합격자 로우 데이터와 CSV/JSON 내보내기를 무제한으로 열람하려면 <a href="https://www.crossadmit.com/premium" style="color:#111;font-weight:700">CrossAdmit Pass ($9.90)</a>를 확인해 보세요.</p>
            </div>`
          : `<div style="font-family:sans-serif;max-width:560px;line-height:1.6;color:#111">
              <h2 style="margin:0 0 12px">Your CrossAdmit 2026 Starter Kit is Ready</h2>
              <p>Hi${name ? ` ${name}` : ""}, thanks for requesting the CrossAdmit starter kit.</p>
              <p><a href="https://www.crossadmit.com/resources/Study-in-Korea-2026-Starter-Kit.pdf" style="display:inline-block;background:#18181B;color:#FDE047;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700">Download 2026 Starter Kit PDF →</a></p>
              <hr style="border:none;border-top:1px solid #e5e5e5;margin:20px 0"/>
              <p style="font-size:13px;color:#555">Want full access to all 83,577+ verified admission records &amp; CSV/JSON exports? Explore <a href="https://www.crossadmit.com/premium" style="color:#111;font-weight:700">CrossAdmit Pass ($9.90)</a>.</p>
            </div>`;
        const emailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from: fromAddr, to: [contact], subject, html }),
        });
        emailSent = emailRes.ok;
      } catch (e) {
        console.warn("[API /guides/lead] Resend email skipped:", e);
      }
    }

    return NextResponse.json({
      success: true,
      referenceId: refId,
      savedToSupabase,
      emailSent,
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
