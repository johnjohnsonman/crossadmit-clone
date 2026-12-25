import crypto from "crypto";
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
  fetchLiveAdmissionsFromSupabase,
  upsertCrossAdmitToSupabase,
  upsertAdmissionToSupabase,
  deleteUserSubmissionFromStore,
} from "@/lib/supabase";
import type { CrossAdmitSubmission, CrossAdmitSpecs, AdmissionRecord } from "@/lib/types";
import { sanitizeUserText, sanitizeStringArray, sanitizeRecordMap } from "@/lib/security";
import { attachG2gCookie } from "@/lib/premiumServer";

function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(`ca_rec_v1:${raw}`).digest("hex");
}

function stripSecrets<T extends { authorTokenHash?: string; passwordHash?: string }>(obj: T): T {
  const clone = { ...obj };
  delete clone.authorTokenHash;
  delete clone.passwordHash;
  return clone;
}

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
      return NextResponse.json({ success: true, submission: stripSecrets(found) });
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
        { success: true, submissions: filtered.map(stripSecrets) },
        { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } }
      );
    }

    // 4. Full comparisons + summary stats
    const comparisons = buildAllComparisons(verifiedOnly);
    const universities = getUniversities();
    const recentSubmissions = [...submissions]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12)
      .map(stripSecrets);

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
      waitlistedUniversities,
      waitlistedSlugs,
      appliedUniversities,
      appliedSlugs,
      rejectedUniversities,
      rejectedSlugs,
      primaryStatus,
      admittedMajors,
      registeredMajor,
      reasonTags,
      quote,
      verified,
      year,
      admissionType,
      specs,
      username,
      deletePassword,
      password,
      authorToken,
    } = body;

    const cleanAdmittedInput = Array.isArray(admittedUniversities)
      ? sanitizeStringArray(admittedUniversities, 10, 100)
      : [];
    const cleanWaitlistedInput = Array.isArray(waitlistedUniversities)
      ? sanitizeStringArray(waitlistedUniversities, 10, 100)
      : [];
    const cleanAppliedInput = Array.isArray(appliedUniversities)
      ? sanitizeStringArray(appliedUniversities, 10, 100)
      : [];
    const cleanRejectedInput = Array.isArray(rejectedUniversities)
      ? sanitizeStringArray(rejectedUniversities, 10, 100)
      : [];

    const totalSubmittedSchools =
      cleanAdmittedInput.length +
      cleanWaitlistedInput.length +
      cleanAppliedInput.length +
      cleanRejectedInput.length;

    if (totalSubmittedSchools < 1 || totalSubmittedSchools > 12) {
      return NextResponse.json(
        { success: false, error: "최소 1개 이상, 최대 12개 이하의 대학을 선택해 주세요." },
        { status: 400 }
      );
    }

    const isPositiveAdmission = cleanAdmittedInput.length >= 1;
    if (isPositiveAdmission && (!registeredUniversity || !cleanAdmittedInput.includes(registeredUniversity))) {
      return NextResponse.json(
        { success: false, error: "최종 등록 대학은 합격 대학 목록에 포함되어 있어야 합니다." },
        { status: 400 }
      );
    }
    if (!registeredUniversity) {
      return NextResponse.json(
        { success: false, error: "대표 대학을 선택해 주세요." },
        { status: 400 }
      );
    }

    const submissions = getCrossAdmitSubmissions();
    const universities = getUniversities();
    const byName = new Map(universities.map((u) => [u.name.ko, u]));
    const byEn = new Map(universities.map((u) => [u.name.en, u]));

    const resolvedSlugs: string[] = Array.isArray(admittedSlugs)
      ? admittedSlugs
      : cleanAdmittedInput.map((n: string) => byName.get(n)?.slug || byEn.get(n)?.slug || n);
    const resolvedWaitlistedSlugs: string[] = Array.isArray(waitlistedSlugs)
      ? sanitizeStringArray(waitlistedSlugs, 10, 80)
      : cleanWaitlistedInput.map((n: string) => byName.get(n)?.slug || byEn.get(n)?.slug || n);
    const resolvedAppliedSlugs: string[] = Array.isArray(appliedSlugs)
      ? sanitizeStringArray(appliedSlugs, 10, 80)
      : cleanAppliedInput.map((n: string) => byName.get(n)?.slug || byEn.get(n)?.slug || n);
    const resolvedRejectedSlugs: string[] = Array.isArray(rejectedSlugs)
      ? sanitizeStringArray(rejectedSlugs, 10, 80)
      : cleanRejectedInput.map((n: string) => byName.get(n)?.slug || byEn.get(n)?.slug || n);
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

    const cleanUsername = sanitizeUserText(username, 24) || "익명";
    const rawPw = typeof deletePassword === "string" ? deletePassword.trim() : typeof password === "string" ? password.trim() : "";
    const rawToken = typeof authorToken === "string" ? authorToken.trim() : "";
    const passwordHash = rawPw.length >= 4 ? sha256Hex(rawPw) : undefined;
    const authorTokenHash = rawToken.length >= 6 ? sha256Hex(rawToken) : undefined;
    const hasPassword = Boolean(passwordHash);

    const idSuffix = Date.now().toString(36);
    const resolvedPrimaryStatus: "등록" | "합격" | "대기" | "지원" | "불합격" = isPositiveAdmission
      ? "등록"
      : primaryStatus === "대기" || primaryStatus === "불합격" || primaryStatus === "지원"
      ? primaryStatus
      : "지원";

    const newSubmission: CrossAdmitSubmission = {
      id: `user-ca-${idSuffix}`,
      admittedUniversities: cleanAdmittedInput,
      registeredUniversity: sanitizeUserText(registeredUniversity, 100),
      admittedSlugs: sanitizeStringArray(resolvedSlugs, 10, 80),
      registeredSlug: sanitizeUserText(resolvedRegSlug, 80),
      ...(cleanWaitlistedInput.length > 0 ? { waitlistedUniversities: cleanWaitlistedInput, waitlistedSlugs: resolvedWaitlistedSlugs } : {}),
      ...(cleanAppliedInput.length > 0 ? { appliedUniversities: cleanAppliedInput, appliedSlugs: resolvedAppliedSlugs } : {}),
      ...(cleanRejectedInput.length > 0 ? { rejectedUniversities: cleanRejectedInput, rejectedSlugs: resolvedRejectedSlugs } : {}),
      admittedMajors: cleanMajors,
      registeredMajor: cleanRegMajor,
      reasonTags: cleanTags,
      quote: cleanQuote,
      review: cleanQuote || undefined,
      ...(cleanAdmissionType ? { admissionType: cleanAdmissionType } : {}),
      ...(cleanSpecs ? { specs: cleanSpecs } : {}),
      verified: Boolean(verified),
      year: parsedYear,
      username: cleanUsername,
      ...(authorTokenHash ? { authorTokenHash } : {}),
      ...(passwordHash ? { passwordHash, hasPassword } : {}),
      source: "direct",
      createdAt: new Date().toISOString(),
    };

    if (isPositiveAdmission) {
      submissions.unshift(newSubmission);
      saveCrossAdmitSubmissions(submissions);
    }

    // Mirror into all-admissions.json for the LiveWire Raw DB (supports all 5 statuses: 등록/합격/대기/지원/불합격!)
    const regUni = byName.get(registeredUniversity) || byEn.get(registeredUniversity);
    const newAdmRecord: AdmissionRecord = {
      id: `user-adm-${idSuffix}`,
      university: regUni?.name.ko || registeredUniversity,
      universityEn: regUni?.name.en || registeredUniversity,
      universitySlug: regUni?.slug,
      major: newSubmission.registeredMajor || "전공 미지정",
      year: parsedYear,
      admissionType: cleanAdmissionType || (regUni?.region === "KR" ? "수시/정시" : "Global Admission"),
      status: resolvedPrimaryStatus,
      createdAt: newSubmission.createdAt,
      source: newSubmission.verified ? "verified" : "user",
      username: cleanUsername,
      ...(authorTokenHash ? { authorTokenHash } : {}),
      ...(passwordHash ? { passwordHash, hasPassword } : {}),
      alsoAdmitted: isPositiveAdmission ? cleanAdmittedInput.filter((u: string) => u !== registeredUniversity) : [],
      ...(cleanWaitlistedInput.length > 0
        ? { waitlistedSchools: cleanWaitlistedInput.filter((u: string) => isPositiveAdmission || u !== registeredUniversity) }
        : {}),
      ...(cleanAppliedInput.length > 0
        ? { appliedSchools: cleanAppliedInput.filter((u: string) => isPositiveAdmission || u !== registeredUniversity) }
        : {}),
      ...(cleanRejectedInput.length > 0
        ? { rejectedSchools: cleanRejectedInput.filter((u: string) => isPositiveAdmission || u !== registeredUniversity) }
        : {}),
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

    // Persist permanently to Vercel Blob + Supabase Postgres (only write CrossAdmitSubmission when admitted >= 1 so VS stats stay 100% pure!)
    const [sbCa, sbAdm] = await Promise.all([
      isPositiveAdmission ? upsertCrossAdmitToSupabase(newSubmission) : Promise.resolve({ ok: true }),
      upsertAdmissionToSupabase(newAdmRecord),
    ]);

    const res = NextResponse.json({
      success: true,
      id: isPositiveAdmission ? newSubmission.id : newAdmRecord.id,
      admissionId: newAdmRecord.id,
      primaryStatus: resolvedPrimaryStatus,
      hasPassword,
      submission: stripSecrets(newSubmission),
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

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const rawId = typeof body?.id === "string" ? body.id.trim() : "";
    const rawPassword = typeof body?.password === "string" ? body.password.trim() : "";
    const rawToken = typeof body?.authorToken === "string" ? body.authorToken.trim() : "";

    if (!rawId || (!rawId.startsWith("user-ca-") && !rawId.startsWith("user-adm-"))) {
      return NextResponse.json(
        { success: false, error: "직접 등록한 사용자 기록만 삭제할 수 있습니다." },
        { status: 400 }
      );
    }

    const suffix = rawId.replace(/^user-(?:ca|adm)-/, "");
    const caId = `user-ca-${suffix}`;
    const admId = `user-adm-${suffix}`;

    const [liveCa, liveAdm] = await Promise.all([
      fetchLiveCrossAdmitsFromSupabase(true),
      fetchLiveAdmissionsFromSupabase(true),
    ]);
    const localCa = getCrossAdmitSubmissions();
    const localAdm = getAdmissionRecords();

    const targetCa = liveCa.find((s) => s.id === caId) || localCa.find((s) => s.id === caId);
    const targetAdm = liveAdm.find((a) => a.id === admId) || localAdm.find((a) => a.id === admId);

    if (!targetCa && !targetAdm) {
      return NextResponse.json(
        { success: false, error: "삭제할 기록을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const storedTokenHash = targetCa?.authorTokenHash || targetAdm?.authorTokenHash;
    const storedPwHash = targetCa?.passwordHash || targetAdm?.passwordHash;

    const tokenMatches = Boolean(
      storedTokenHash && rawToken && sha256Hex(rawToken) === storedTokenHash
    );
    const pwMatches = Boolean(
      storedPwHash && rawPassword && sha256Hex(rawPassword) === storedPwHash
    );

    if (!tokenMatches && !pwMatches) {
      return NextResponse.json(
        {
          success: false,
          error: storedPwHash
            ? "삭제 비밀번호가 일치하지 않거나 작성한 기기가 아닙니다."
            : "작성한 브라우저에서만 삭제할 수 있는 기록입니다.",
        },
        { status: 403 }
      );
    }

    await deleteUserSubmissionFromStore(rawId);

    // Also remove from local JSON if present (safe no-op on read-only serverless fs)
    try {
      const nextCa = localCa.filter((s) => s.id !== caId && s.id !== rawId);
      if (nextCa.length !== localCa.length) saveCrossAdmitSubmissions(nextCa);
      const nextAdm = localAdm.filter((a) => a.id !== admId && a.id !== rawId);
      if (nextAdm.length !== localAdm.length) saveAdmissionRecords(nextAdm);
    } catch {
      // serverless read-only filesystem
    }

    return NextResponse.json({
      success: true,
      deletedId: rawId,
      caId,
      admId,
    });
  } catch (error) {
    console.error("[API /crossadmit DELETE] Error:", error);
    return NextResponse.json({ success: false, error: "삭제 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
