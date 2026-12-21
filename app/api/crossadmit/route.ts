import { NextResponse } from "next/server";
import {
  buildAllComparisons,
  getCrossAdmitSubmissions,
  saveCrossAdmitSubmissions,
  getUniversities,
  getAdmissionRecords,
  saveAdmissionRecords,
} from "@/lib/dataStore";
import {
  fetchLiveCrossAdmitsFromSupabase,
  upsertCrossAdmitToSupabase,
  upsertAdmissionToSupabase,
} from "@/lib/supabase";
import type { CrossAdmitSubmission, CrossAdmitSpecs, AdmissionRecord } from "@/lib/types";
import { sanitizeUserText, sanitizeStringArray, sanitizeRecordMap } from "@/lib/security";
import { attachG2gCookie } from "@/lib/premiumServer";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const comparisonId = searchParams.get("id");
    const submissionId = searchParams.get("submissionId");
    const university1 = searchParams.get("university1");
    const university2 = searchParams.get("university2");
    const verifiedOnly = searchParams.get("verified") === "true";

    const localSubs = getCrossAdmitSubmissions();
    const liveSubs = await fetchLiveCrossAdmitsFromSupabase();
    const seenIds = new Set(liveSubs.map((s) => s.id));
    const submissions = [...liveSubs, ...localSubs.filter((s) => !seenIds.has(s.id))];

    // 1. Lookup single submission record (for /card/[id])
    if (submissionId) {
      const found = submissions.find((s) => s.id === submissionId) || submissions[0];
      if (!found) {
        return NextResponse.json({ success: false, error: "Record not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, submission: found });
    }

    // 2. Lookup specific comparison by ID
    if (comparisonId) {
      const all = buildAllComparisons(verifiedOnly);
      const decoded = decodeURIComponent(comparisonId);
      const found = all.find(
        (c) => c.id === comparisonId || c.id === decoded || decodeURIComponent(c.id) === decoded
      );
      if (!found) {
        return NextResponse.json({ success: false, error: "Comparison not found" }, { status: 404 });
      }
      return NextResponse.json(
        { success: true, comparison: found },
        { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } }
      );
    }

    // 3. Individual submissions for a university pair
    if (university1 && university2) {
      const filtered = submissions
        .filter((s) => {
          const match1 =
            s.admittedUniversities.includes(university1) ||
            (s.admittedSlugs && s.admittedSlugs.includes(university1));
          const match2 =
            s.admittedUniversities.includes(university2) ||
            (s.admittedSlugs && s.admittedSlugs.includes(university2));
          if (!match1 || !match2) return false;
          if (verifiedOnly && !s.verified) return false;
          return true;
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return NextResponse.json(
        { success: true, submissions: filtered },
        { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } }
      );
    }

    // 4. Full comparisons + summary stats
    const comparisons = buildAllComparisons(verifiedOnly);
    const universities = getUniversities();
    const recentSubmissions = [...submissions]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12);

    return NextResponse.json(
      {
        success: true,
        comparisons,
        totalSubmissions: submissions.length,
        verifiedSubmissions: submissions.filter((s) => s.verified).length,
        totalUniversities: universities.length,
        recentSubmissions,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("[API /crossadmit GET] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to load crossadmit stats" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      admittedUniversities,
      registeredUniversity,
      admittedSlugs,
      registeredSlug,
      admittedMajors,
      registeredMajor,
      reasonTags,
      quote,
      verified,
      year,
      admissionType,
      specs,
    } = body;

    if (!Array.isArray(admittedUniversities) || admittedUniversities.length < 1 || admittedUniversities.length > 10) {
      return NextResponse.json(
        { success: false, error: "최소 1개 이상, 최대 10개 이하의 합격 대학을 선택해 주세요." },
        { status: 400 }
      );
    }

    if (!registeredUniversity || !admittedUniversities.includes(registeredUniversity)) {
      return NextResponse.json(
        { success: false, error: "최종 등록 대학은 합격 대학 목록에 포함되어 있어야 합니다." },
        { status: 400 }
      );
    }

    const submissions = getCrossAdmitSubmissions();
    const universities = getUniversities();
    const byName = new Map(universities.map((u) => [u.name.ko, u]));
    const byEn = new Map(universities.map((u) => [u.name.en, u]));

    const resolvedSlugs: string[] = Array.isArray(admittedSlugs)
      ? admittedSlugs
      : admittedUniversities.map((n: string) => byName.get(n)?.slug || byEn.get(n)?.slug || n);
    const resolvedRegSlug: string =
      registeredSlug ||
      byName.get(registeredUniversity)?.slug ||
      byEn.get(registeredUniversity)?.slug ||
      registeredUniversity;

    const parsedYear = Number(year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2030) {
      return NextResponse.json(
        { success: false, error: "입학 연도를 선택해 주세요 (1950~2030)." },
        { status: 400 }
      );
    }

    const cleanQuote = sanitizeUserText(quote, 240);
    const cleanTags = sanitizeStringArray(reasonTags, 5, 30);
    const cleanMajors = sanitizeRecordMap(admittedMajors, 10, 80);
    const cleanRegMajor = sanitizeUserText(
      registeredMajor || cleanMajors[registeredUniversity] || "",
      80
    );
    const cleanAdmissionType = sanitizeUserText(admissionType, 40) || undefined;

    let cleanSpecs: CrossAdmitSpecs | undefined;
    if (specs && typeof specs === "object") {
      const gpa = sanitizeUserText(specs.gpa, 40);
      const testScore = sanitizeUserText(specs.testScore, 60);
      const apIb = sanitizeUserText(specs.apIb, 60);
      const scholarship = sanitizeUserText(specs.scholarship, 60);
      const demographics = sanitizeUserText(specs.demographics, 60);
      const extracurriculars = Array.isArray(specs.extracurriculars)
        ? sanitizeStringArray(specs.extracurriculars, 6, 80)
        : [];
      if (gpa || testScore || apIb || scholarship || demographics || extracurriculars.length > 0) {
        cleanSpecs = {
          ...(gpa ? { gpa } : {}),
          ...(testScore ? { testScore } : {}),
          ...(apIb ? { apIb } : {}),
          ...(scholarship ? { scholarship } : {}),
          ...(demographics ? { demographics } : {}),
          ...(extracurriculars.length > 0 ? { extracurriculars } : {}),
        };
      }
    }

    const newSubmission: CrossAdmitSubmission = {
      id: `user-ca-${Date.now().toString(36)}`,
      admittedUniversities: sanitizeStringArray(admittedUniversities, 10, 100),
      registeredUniversity: sanitizeUserText(registeredUniversity, 100),
      admittedSlugs: sanitizeStringArray(resolvedSlugs, 10, 80),
      registeredSlug: sanitizeUserText(resolvedRegSlug, 80),
      admittedMajors: cleanMajors,
      registeredMajor: cleanRegMajor,
      reasonTags: cleanTags,
      quote: cleanQuote,
      review: cleanQuote || undefined,
      ...(cleanAdmissionType ? { admissionType: cleanAdmissionType } : {}),
      ...(cleanSpecs ? { specs: cleanSpecs } : {}),
      verified: Boolean(verified),
      year: parsedYear,
      source: "direct",
      createdAt: new Date().toISOString(),
    };

    submissions.unshift(newSubmission);
    saveCrossAdmitSubmissions(submissions);

    // Also mirror into all-admissions.json for the Admissions DB
    const regUni = byName.get(registeredUniversity) || byEn.get(registeredUniversity);
    const newAdmRecord: AdmissionRecord = {
      id: `user-adm-${newSubmission.id.replace(/^user-ca-/, "")}`,
      university: regUni?.name.ko || registeredUniversity,
      universityEn: regUni?.name.en || registeredUniversity,
      universitySlug: regUni?.slug,
      major: newSubmission.registeredMajor || "전공 미지정",
      year: parsedYear,
      admissionType: cleanAdmissionType || (regUni?.region === "KR" ? "수시/정시" : "Global Admission"),
      status: "등록",
      createdAt: newSubmission.createdAt,
      source: newSubmission.verified ? "verified" : "user",
      username: "member_2027",
      alsoAdmitted: admittedUniversities.filter((u: string) => u !== registeredUniversity),
      review: cleanQuote || undefined,
      ...(cleanSpecs?.gpa || cleanSpecs?.apIb
        ? {
            gpa: {
              ...(cleanSpecs?.gpa ? { unweighted: cleanSpecs.gpa } : {}),
              ...(cleanSpecs?.apIb ? { ap: [cleanSpecs.apIb] } : {}),
            },
          }
        : {}),
      ...(cleanSpecs?.testScore
        ? {
            testScores: {
              type: regUni?.region === "KR" ? "수능/등급" : "SAT/ACT",
              score: cleanSpecs.testScore,
            },
          }
        : {}),
      ...(cleanSpecs?.scholarship ? { scholarships: [cleanSpecs.scholarship] } : {}),
      ...(cleanSpecs?.extracurriculars ? { specialSkills: cleanSpecs.extracurriculars } : {}),
      likes: 1,
      comments: [],
    };
    const allAdm = getAdmissionRecords();
    allAdm.unshift(newAdmRecord);
    saveAdmissionRecords(allAdm);

    // Persist permanently to Supabase Postgres (when configured)
    const [sbCa, sbAdm] = await Promise.all([
      upsertCrossAdmitToSupabase(newSubmission),
      upsertAdmissionToSupabase(newAdmRecord),
    ]);

    const res = NextResponse.json({
      success: true,
      id: newSubmission.id,
      submission: newSubmission,
      persistedToSupabase: sbCa.ok && sbAdm.ok,
      g2gUnlocked24h: true,
      g2gUnlockedDays: 30,
    });
    const entitlement = attachG2gCookie(res, "admission_submit", 30);
    res.headers.set("x-ca-g2g-expires", entitlement.expiresAt || "");
    return res;
  } catch (error) {
    console.error("[API /crossadmit POST] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to save submission" }, { status: 500 });
  }
}
