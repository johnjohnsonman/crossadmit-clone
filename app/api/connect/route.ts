import crypto from "crypto";
import { NextResponse } from "next/server";
import { getLeanUniversityBySlugOrName } from "@/lib/fastUnivStore";
import { attachG2gCookie } from "@/lib/premiumServer";
import {
  persistNewConnectMentor,
  queryConnectMentors,
} from "@/lib/connectStore";
import {
  sanitizePublicMentor,
  type ConnectMentor,
  type ConnectPurposeKey,
  type ConnectSchoolBadge,
} from "@/lib/connectTypes";

export const dynamic = "force-dynamic";

const VALID_PURPOSES = new Set<ConnectPurposeKey>(["admissions", "abroad", "med", "career"]);

function sha256(raw: string): string {
  return crypto.createHash("sha256").update(`ca-connect:${raw}`).digest("hex");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const region = searchParams.get("region") || "all";
    const purpose = searchParams.get("purpose") || "all";
    const school = searchParams.get("school") || "";
    const pair = searchParams.get("pair") || "";
    const q = searchParams.get("q") || "";
    const sortRaw = (searchParams.get("sort") || "random").toLowerCase();
    const sort: "random" | "active" | "latest" =
      sortRaw === "active" || sortRaw === "latest" ? sortRaw : "random";
    const seedParam = Number(searchParams.get("seed") || 0);
    const offset = Number(searchParams.get("offset") || 0);
    const limit = Number(searchParams.get("limit") || 24);

    const data = await queryConnectMentors({
      region,
      purpose,
      school,
      pair,
      q,
      sort,
      seed: Number.isFinite(seedParam) && seedParam > 0 ? seedParam : undefined,
      offset,
      limit,
    });

    return NextResponse.json(
      { success: true, ...data },
      {
        headers: {
          "Cache-Control":
            sort === "random" && !(seedParam > 0)
              ? "no-store, max-age=0"
              : "public, max-age=15, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/connect]", err);
    return NextResponse.json({ success: false, error: "Failed to load mentors" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      nickname?: string;
      schoolSlug?: string;
      schoolName?: string;
      major?: string;
      academicStatus?: "student" | "leave" | "graduated" | "admit";
      coAdmittedSlugs?: string[];
      greeting?: string;
      intro?: string;
      tagsKo?: string[];
      purposes?: string[];
      priceKrw?: number;
      privateContact?: string;
      verifiedSchool?: boolean;
      year?: number;
      deletePassword?: string;
      authorToken?: string;
    };

    const schoolKey = String(body.schoolSlug || body.schoolName || "").trim();
    const major = String(body.major || "").trim().slice(0, 60);
    const privateContact = String(body.privateContact || "").trim().slice(0, 120);

    if (!schoolKey || major.length < 1) {
      return NextResponse.json(
        { success: false, error: "학교와 학과를 입력해 주세요." },
        { status: 400 }
      );
    }
    if (privateContact.length < 3) {
      return NextResponse.json(
        { success: false, error: "연결 요청 알림을 받을 이메일 또는 오픈채팅 주소를 입력해 주세요 (비공개)." },
        { status: 400 }
      );
    }

    const uni = getLeanUniversityBySlugOrName(schoolKey);
    const id = `cm-live-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nickname =
      String(body.nickname || "")
        .replace(/@.*/g, "")
        .trim()
        .slice(0, 20) || "익명 선배";

    const academicStatus: ConnectMentor["academicStatus"] =
      body.academicStatus === "graduated" ||
      body.academicStatus === "leave" ||
      body.academicStatus === "admit"
        ? body.academicStatus
        : "student";

    const primarySchool: ConnectSchoolBadge = {
      ...(uni?.slug ? { slug: uni.slug } : {}),
      name: uni?.name || {
        ko: schoolKey,
        en: schoolKey,
        ja: schoolKey,
        zh: schoolKey,
      },
      shortName: uni?.shortName || schoolKey.slice(0, 14),
      country: uni?.country || "South Korea",
      countryCode: uni?.countryCode || "KR",
      region: uni?.region || "KR",
      ...(uni?.logoUrl ? { logoUrl: uni.logoUrl } : {}),
      color: uni?.color || "#18181B",
      major,
      status: academicStatus === "graduated" ? "graduated" : "enrolled",
      year: Number(body.year) || 2027,
    };

    const schools: ConnectSchoolBadge[] = [primarySchool];
    if (Array.isArray(body.coAdmittedSlugs)) {
      for (const s of body.coAdmittedSlugs.slice(0, 5)) {
        const co = getLeanUniversityBySlugOrName(String(s || ""));
        if (!co || co.slug === primarySchool.slug) continue;
        schools.push({
          slug: co.slug,
          name: co.name,
          shortName: co.shortName,
          country: co.country,
          countryCode: co.countryCode || "KR",
          region: co.region,
          ...(co.logoUrl ? { logoUrl: co.logoUrl } : {}),
          color: co.color || "#18181B",
          major: "",
          status: "admitted",
        });
      }
    }

    const tagsKo = Array.isArray(body.tagsKo)
      ? body.tagsKo
          .map((t) => String(t || "").trim().slice(0, 28))
          .filter(Boolean)
          .slice(0, 8)
      : ["학과 분위기·커리큘럼", "입시·지원 전략"];

    const purposes: ConnectPurposeKey[] = Array.isArray(body.purposes)
      ? (body.purposes.filter((p) => VALID_PURPOSES.has(p as ConnectPurposeKey)) as ConnectPurposeKey[])
      : [];
    if (purposes.length === 0) {
      purposes.push("admissions");
      if (primarySchool.countryCode !== "KR") purposes.push("abroad");
    }

    const priceKrw = Math.max(0, Math.min(200_000, Number(body.priceKrw) || 0));
    const greeting = String(body.greeting || "").trim().slice(0, 90);
    const intro = String(body.intro || "").trim().slice(0, 800);
    const rawPw = String(body.deletePassword || "").trim();
    const rawTok = String(body.authorToken || "").trim();
    const passwordHash = rawPw.length >= 4 ? sha256(rawPw) : undefined;
    const authorTokenHash = rawTok.length >= 6 ? sha256(rawTok) : undefined;

    const newMentor: ConnectMentor = {
      id,
      nickname,
      academicStatus,
      isActiveLegacy: true,
      tier: "live_2026",
      primarySchool,
      schools,
      greeting: greeting || `${primarySchool.shortName} ${major} 편하게 물어보세요!`,
      intro: intro || `${primarySchool.name.ko} ${major} 관련 학과 분위기, 커리큘럼, 입시·진로에 대해 솔직하게 답변드립니다.`,
      tagsKo,
      tagsEn: tagsKo,
      purposes,
      priceKrw,
      isAdmissionMentor: true,
      isCareerMentor: purposes.includes("career"),
      verifiedSchool: Boolean(body.verifiedSchool),
      viewCount: 1,
      reviews: [],
      qnas: [],
      careers: [],
      registeredYear: 2027,
      createdAt: new Date().toISOString(),
      privateContact,
      hasPassword: Boolean(passwordHash),
      ...(passwordHash ? { passwordHash } : {}),
      ...(authorTokenHash ? { authorTokenHash } : {}),
    };

    await persistNewConnectMentor(newMentor);

    const res = NextResponse.json({
      success: true,
      mentor: sanitizePublicMentor(newMentor),
      g2gUnlockedDays: 30,
    });
    attachG2gCookie(res, "connect_mentor_apply", 30);
    return res;
  } catch (err) {
    console.error("[POST /api/connect]", err);
    return NextResponse.json(
      { success: false, error: "멘토 등록 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
