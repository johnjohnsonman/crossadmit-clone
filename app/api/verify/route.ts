import { NextResponse } from "next/server";
import crypto from "crypto";
import { validateAcademicEmail } from "@/lib/emailDomains";

interface PendingOtp {
  code: string;
  expiresAt: number;
  domain: string;
  universitySlug: string | null;
  universityName: string;
  shortName: string;
  attempts: number;
}

// In-memory ephemeral OTP store keyed by SHA-256 hash of email (zero raw PII written to disk)
const otpStore = new Map<string, PendingOtp>();

const SIGNING_SECRET =
  process.env.VERIFY_TOKEN_SECRET ||
  process.env.ADMIN_API_TOKEN ||
  "crossadmit-local-verify-secret-v1";

function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(`${SIGNING_SECRET}:${email.trim().toLowerCase()}`)
    .digest("hex");
}

function cleanupExpired() {
  const now = Date.now();
  for (const [k, v] of otpStore.entries()) {
    if (v.expiresAt < now) otpStore.delete(k);
  }
}

function signVerificationToken(payload: {
  slug: string | null;
  domain: string;
  verifiedAt: string;
}): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SIGNING_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

async function sendResendEmail(
  to: string,
  code: string,
  universityName: string
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from = process.env.VERIFY_FROM_EMAIL || "CrossAdmit <noreply@crossadmit.com>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[CrossAdmit] 학교 이메일 인증 코드: ${code}`,
        html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:3px solid #111;background:#FFFBEB">
          <div style="background:#111;color:#FDE047;display:inline-block;padding:6px 12px;font-weight:900;font-size:14px">CROSSADMIT · GLOBAL DB</div>
          <h2 style="margin:16px 0 8px;font-size:20px;color:#111">${universityName} 이메일 인증 코드</h2>
          <p style="font-size:14px;color:#444;line-height:1.6">아래 6자리 인증 코드를 입력하시면 인증 배지가 활성화됩니다. 이메일 주소는 인증 확인 후 즉시 파기되며 서버에 저장되지 않습니다.</p>
          <div style="margin:20px 0;padding:16px;background:#fff;border:3px solid #111;text-align:center;font-size:32px;font-weight:900;letter-spacing:8px">${code}</div>
          <p style="font-size:12px;color:#666">유효 시간: 10분</p>
        </div>`,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    cleanupExpired();
    const body = await request.json();
    const action = String(body.action || "");
    const rawEmail = String(body.email || "").trim();

    if (!rawEmail) {
      return NextResponse.json(
        { success: false, error: "학교 이메일 주소를 입력해 주세요." },
        { status: 400 }
      );
    }

    const check = validateAcademicEmail(rawEmail);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.reason || "유효한 대학 이메일이 아닙니다." },
        { status: 400 }
      );
    }

    const emailKey = hashEmail(rawEmail);

    if (action === "request") {
      const code = String(crypto.randomInt(100000, 999999));
      const universitySlug = check.matchedUniversity?.slug || null;
      const universityName =
        check.matchedUniversity?.name.ko || `${check.domain} 소속 대학`;
      const shortName =
        check.matchedUniversity?.shortName ||
        check.domain.split(".")[0].toUpperCase().slice(0, 8);

      otpStore.set(emailKey, {
        code,
        expiresAt: Date.now() + 10 * 60 * 1000,
        domain: check.domain,
        universitySlug,
        universityName,
        shortName,
        attempts: 0,
      });

      const sentViaResend = await sendResendEmail(rawEmail, code, universityName);

      return NextResponse.json({
        success: true,
        deliveryMode: sentViaResend ? "email" : "preview",
        // Only expose demoCode when no production email provider is configured
        ...(sentViaResend ? {} : { demoCode: code }),
        domain: check.domain,
        university: check.matchedUniversity
          ? {
              slug: check.matchedUniversity.slug,
              name: check.matchedUniversity.name,
              shortName: check.matchedUniversity.shortName,
              color: check.matchedUniversity.color,
              country: check.matchedUniversity.country,
            }
          : {
              slug: null,
              name: { ko: universityName, en: universityName, zh: universityName, ja: universityName },
              shortName,
              color: "#111111",
              country: "Academic Institution",
            },
      });
    }

    if (action === "confirm") {
      const code = String(body.code || "").trim();
      const pending = otpStore.get(emailKey);

      if (!pending || pending.expiresAt < Date.now()) {
        otpStore.delete(emailKey);
        return NextResponse.json(
          { success: false, error: "인증 코드가 만료되었거나 존재하지 않습니다. 다시 요청해 주세요." },
          { status: 400 }
        );
      }

      if (pending.attempts >= 5) {
        otpStore.delete(emailKey);
        return NextResponse.json(
          { success: false, error: "인증 시도 횟수를 초과했습니다. 새 코드를 발급받아 주세요." },
          { status: 429 }
        );
      }

      if (pending.code !== code) {
        pending.attempts += 1;
        return NextResponse.json(
          { success: false, error: "인증 코드가 일치하지 않습니다. 6자리 숫자를 다시 확인해 주세요." },
          { status: 400 }
        );
      }

      // One-time use: immediately remove from memory
      otpStore.delete(emailKey);

      const verifiedAt = new Date().toISOString();
      const token = signVerificationToken({
        slug: pending.universitySlug,
        domain: pending.domain,
        verifiedAt,
      });

      return NextResponse.json({
        success: true,
        verified: true,
        token,
        verifiedAt,
        domain: pending.domain,
        universitySlug: pending.universitySlug,
        universityName: pending.universityName,
        shortName: pending.shortName,
      });
    }

    return NextResponse.json(
      { success: false, error: "Invalid action. Expected 'request' or 'confirm'." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/verify]", err);
    return NextResponse.json(
      { success: false, error: "이메일 인증 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
