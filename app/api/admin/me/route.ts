import { NextResponse } from "next/server";
import {
  attachAdminCookie,
  clearAdminCookie,
  isAdminRequest,
  verifyAdminPassword,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return NextResponse.json(
    { isAdmin: isAdminRequest(request) },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { password?: string };
    const pw = String(body.password || "");
    if (!verifyAdminPassword(pw)) {
      return NextResponse.json(
        { success: false, error: "비밀번호가 올바르지 않습니다." },
        { status: 401 }
      );
    }
    const res = NextResponse.json({ success: true, isAdmin: true });
    attachAdminCookie(res);
    return res;
  } catch {
    return NextResponse.json({ success: false, error: "로그인 처리 중 오류" }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true, isAdmin: false });
  clearAdminCookie(res);
  return res;
}
