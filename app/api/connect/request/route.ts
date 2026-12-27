import { NextResponse } from "next/server";
import { getConnectMentorById, persistConnectRequest } from "@/lib/connectStore";
import type { ConnectRequestRecord } from "@/lib/connectTypes";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set(["applicant", "student", "parent", "exchange", "other"]);
const VALID_FORMATS = new Set(["text", "video", "offline"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      mentorId?: string;
      requesterNick?: string;
      requesterRole?: string;
      topic?: string;
      preferredFormat?: string;
      message?: string;
      replyContact?: string;
      isPassHolder?: boolean;
    };

    const mentorId = String(body.mentorId || "").trim();
    const message = String(body.message || "").trim().slice(0, 1500);
    const replyContact = String(body.replyContact || "").trim().slice(0, 120);

    if (!mentorId || message.length < 5) {
      return NextResponse.json(
        { success: false, error: "궁금한 내용을 5자 이상 적어 주세요." },
        { status: 400 }
      );
    }
    if (replyContact.length < 3) {
      return NextResponse.json(
        { success: false, error: "답변을 받으실 이메일 또는 오픈채팅/연락처를 남겨 주세요." },
        { status: 400 }
      );
    }

    const mentor = await getConnectMentorById(mentorId);
    if (!mentor) {
      return NextResponse.json({ success: false, error: "선배 프로필을 찾을 수 없습니다." }, { status: 404 });
    }

    const cookieHeader = request.headers.get("cookie") || "";
    const hasPassCookie = cookieHeader.includes("ca_pass_v1=");

    const reqRecord: ConnectRequestRecord = {
      id: `creq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      mentorId: mentor.id,
      mentorNickname: mentor.nickname,
      mentorSchool: mentor.primarySchool.name.ko || mentor.primarySchool.name.en,
      mentorMajor: mentor.primarySchool.major,
      requesterNick: String(body.requesterNick || "").trim().slice(0, 24) || "익명",
      requesterRole: (VALID_ROLES.has(String(body.requesterRole))
        ? body.requesterRole
        : "applicant") as ConnectRequestRecord["requesterRole"],
      topic: String(body.topic || "학과·입시 상담").trim().slice(0, 60),
      preferredFormat: (VALID_FORMATS.has(String(body.preferredFormat))
        ? body.preferredFormat
        : "text") as ConnectRequestRecord["preferredFormat"],
      message,
      replyContact,
      isPassHolder: Boolean(hasPassCookie || body.isPassHolder),
      createdAt: new Date().toISOString(),
      status: "pending",
    };

    await persistConnectRequest(reqRecord);

    return NextResponse.json({
      success: true,
      requestId: reqRecord.id,
      mentorNickname: mentor.nickname,
      status: "pending",
    });
  } catch (err) {
    console.error("[POST /api/connect/request]", err);
    return NextResponse.json(
      { success: false, error: "연결 요청 접수 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
