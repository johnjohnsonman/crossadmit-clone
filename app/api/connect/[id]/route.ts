import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  deleteConnectMentorById,
  getConnectMentorById,
  queryConnectMentors,
} from "@/lib/connectStore";
import { sanitizePublicMentor } from "@/lib/connectTypes";

export const dynamic = "force-dynamic";

function sha256(raw: string): string {
  return crypto.createHash("sha256").update(`ca-connect:${raw}`).digest("hex");
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const mentor = await getConnectMentorById(decodeURIComponent(id));
    if (!mentor) {
      return NextResponse.json({ success: false, error: "Mentor not found" }, { status: 404 });
    }

    const relatedFeed = await queryConnectMentors({
      school: mentor.primarySchool.slug || undefined,
      region: mentor.primarySchool.slug ? "all" : mentor.primarySchool.countryCode === "KR" ? "KR" : "INTL",
      limit: 6,
    });
    const related = relatedFeed.mentors.filter((m) => m.id !== mentor.id).slice(0, 4);

    return NextResponse.json(
      {
        success: true,
        mentor: sanitizePublicMentor(mentor),
        related,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=15, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/connect/[id]]", err);
    return NextResponse.json({ success: false, error: "Failed to load mentor" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const decodedId = decodeURIComponent(id);
    if (!decodedId.startsWith("cm-live-")) {
      return NextResponse.json(
        { success: false, error: "직접 등록한 선배 프로필만 삭제할 수 있습니다." },
        { status: 403 }
      );
    }

    const mentor = await getConnectMentorById(decodedId);
    if (!mentor) {
      return NextResponse.json({ success: false, error: "프로필을 찾을 수 없습니다." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      password?: string;
      authorToken?: string;
    };
    const pw = String(body.password || "").trim();
    const tok = String(body.authorToken || "").trim();

    const pwMatch = Boolean(mentor.passwordHash && pw && sha256(pw) === mentor.passwordHash);
    const tokMatch = Boolean(mentor.authorTokenHash && tok && sha256(tok) === mentor.authorTokenHash);

    if (!pwMatch && !tokMatch) {
      return NextResponse.json(
        { success: false, error: "삭제 비밀번호가 일치하지 않습니다." },
        { status: 403 }
      );
    }

    await deleteConnectMentorById(decodedId);
    return NextResponse.json({ success: true, deletedId: decodedId });
  } catch (err) {
    console.error("[DELETE /api/connect/[id]]", err);
    return NextResponse.json({ success: false, error: "삭제 중 오류가 발생했습니다." }, { status: 500 });
  }
}
