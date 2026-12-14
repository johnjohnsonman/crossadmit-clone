import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Database,
  FilePlus2,
  GraduationCap,
  Share2,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  getAdmissionRecords,
  getCrossAdmitSubmissions,
  getUniversities,
} from "@/lib/dataStore";
import { resolveAdmissionById } from "@/lib/admissionLookup";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "@/lib/types";
import AdmissionComments from "@/components/admission/AdmissionComments";
import LikeButton from "@/components/admission/LikeButton";
import StructuredData from "@/components/StructuredData";
import UniversityEmblem from "@/components/UniversityEmblem";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

interface ResolvedOfferSchool {
  name: string;
  enName?: string;
  shortName: string;
  slug?: string;
  color: string;
  logoUrl?: string;
  country?: string;
  city?: string;
  countryCode?: string;
  major?: string;
  isEnrolled: boolean;
}

function buildUniLookup(unis: UniversityProfile[]) {
  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    // Also index campus-suffix stripped Korean names ("연세대학교(서울캠)" -> "연세대학교")
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) {
      byName.set(stripped, u);
    }
  }
  const find = (key?: string) => {
    if (!key) return undefined;
    const k = key.trim().replace(/’/g, "'").toLowerCase();
    return bySlug.get(k) || byName.get(k) || byName.get(k.replace(/\([^)]*캠\)$/, "").trim());
  };
  return { bySlug, byName, find };
}

function findLinkedCrossAdmit(
  admId: string,
  subs: CrossAdmitSubmission[],
  record?: AdmissionRecord,
  primarySlug?: string
): CrossAdmitSubmission | undefined {
  const candidates = new Set<string>([admId]);
  if (admId.includes("-adm-")) {
    candidates.add(admId.replace("-adm-", "-"));
  }
  if (admId.startsWith("pub-adm-")) candidates.add(`pub-${admId.slice(8)}`);
  if (admId.startsWith("kr-snumed-adm-")) candidates.add(`kr-snumed-${admId.slice(14)}`);
  if (admId.startsWith("kr-snuyon-adm-")) candidates.add(`kr-snuyon-${admId.slice(14)}`);
  if (admId.startsWith("kr-snuku-adm-")) candidates.add(`kr-snuku-${admId.slice(13)}`);
  if (admId.startsWith("kr-reg-adm-")) candidates.add(`kr-reg-${admId.slice(11)}`);
  if (admId.startsWith("kr-dc-adm-")) candidates.add(`kr-dc-${admId.slice(10)}`);
  if (admId.startsWith("legacy-adm-")) candidates.add(`legacy-ca-${admId.slice(11)}`);
  if (admId.startsWith("pub-kr-adm-")) candidates.add(`pub-kr-${admId.slice(11)}`);
  if (admId.startsWith("adm-")) {
    candidates.add(admId.slice(4));
    candidates.add(`ca-${admId.slice(4)}`);
  }

  const byId = subs.find((s) => candidates.has(s.id));
  if (byId) return byId;

  // Fallback content match for linked cross-admit records whose wave prefix differs
  if (record && record.review && record.review.length >= 24) {
    const revPrefix = record.review.slice(0, 40);
    return subs.find(
      (s) =>
        (s.year === record.year || !s.year) &&
        ((primarySlug && s.registeredSlug === primarySlug) ||
          s.registeredUniversity === record.university) &&
        (s.review?.startsWith(revPrefix) || s.quote?.startsWith(revPrefix))
    );
  }
  return undefined;
}

function resolveSchoolMajor(options: {
  admittedMajors?: Record<string, string>;
  uni?: UniversityProfile;
  rawName?: string;
  explicitSlug?: string;
  reviewText?: string;
  isEnrolled: boolean;
  primaryMajor?: string;
}): string | undefined {
  const { admittedMajors, uni, rawName, explicitSlug, reviewText, isEnrolled, primaryMajor } = options;

  const isUseful = (m?: string) => {
    const s = (m || "").trim();
    return Boolean(s && !/^(전공\s*미상|미정|undecided|unknown|-)$/i.test(s));
  };

  if (admittedMajors && typeof admittedMajors === "object") {
    const lowerMap = new Map<string, string>();
    for (const [k, v] of Object.entries(admittedMajors)) {
      if (!isUseful(v)) continue;
      const nk = k.trim().toLowerCase();
      lowerMap.set(nk, v.trim());
      const stripped = nk.replace(/\([^)]*캠\)$/, "").trim();
      if (stripped && !lowerMap.has(stripped)) lowerMap.set(stripped, v.trim());
    }
    const keysToTry = [
      rawName,
      explicitSlug,
      uni?.name.ko,
      uni?.name.ko?.replace(/\([^)]*캠\)$/, "").trim(),
      uni?.name.en,
      uni?.shortName,
      uni?.slug,
    ].filter((x): x is string => Boolean(x && x.trim()));

    for (const k of keysToTry) {
      const hit = lowerMap.get(k.trim().toLowerCase());
      if (hit) return hit;
    }
  }

  if (isEnrolled && isUseful(primaryMajor)) {
    return primaryMajor!.trim();
  }

  // Fallback: extract explicit "학교명(학과명)" mention from review text (e.g. "아주대학교(의예과)")
  if (reviewText) {
    const nameTokens = Array.from(
      new Set(
        [
          rawName,
          uni?.name.ko,
          uni?.name.ko?.replace(/\([^)]*캠\)$/, "").trim(),
          uni?.name.ko?.replace(/대학교$/, "대"),
          uni?.name.en,
          uni?.shortName,
        ].filter((x): x is string => Boolean(x && x.trim().length >= 2))
      )
    );
    for (const tok of nameTokens) {
      const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const m = reviewText.match(new RegExp(`${escaped}\\s*\\(([^()]{2,28})\\)`, "i"));
      if (m && isUseful(m[1]) && !/캠$|본교|분교|서울|글로벌|국제|수원|신촌|안암/i.test(m[1].trim())) {
        return m[1].trim();
      }
    }
  }

  return undefined;
}

function formatTestScore(type?: string, score?: string): string {
  const t = (type || "").trim();
  const s = (score || "").trim();
  if (!t && !s) return "";
  if (!s) return t;
  if (!t) return s;
  if (s.toLowerCase().startsWith(t.toLowerCase())) return s;
  return `${t} ${s}`;
}

const BASE_URL = "https://www.crossadmit.com";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await Promise.resolve(params);
  const resolved = await resolveAdmissionById(resolvedParams.id);
  const record = resolved?.record;
  if (!record) {
    return {
      title: "Admissions Profile | CrossAdmit",
      description: "Verified global university admissions, waitlist, and rejection profile.",
    };
  }

  const school = record.universityEn || record.university;
  const statusLabel =
    record.status === "불합격"
      ? "Rejected / 불합격"
      : record.status === "대기"
      ? "Waitlisted / 대기"
      : record.status === "등록"
      ? "Enrolled / 최종 등록"
      : "Admitted / 합격";

  const specParts: string[] = [];
  const gpaVal = record.gpa?.unweighted || record.gpa?.weighted;
  if (gpaVal) specParts.push(`GPA ${gpaVal}`);
  const testStr = formatTestScore(record.testScores?.type, record.testScores?.score);
  if (testStr) specParts.push(testStr);
  const specSummary = specParts.length > 0 ? ` · ${specParts.join(" · ")}` : "";

  const alsoCount = record.alsoAdmitted?.length || 0;
  const rejCount = record.rejectedSchools?.length || 0;
  const extraCountText =
    alsoCount > 0 || rejCount > 0
      ? ` (+${alsoCount} admitted, ${rejCount} rejected)`
      : "";

  const title = `${school} ${record.major} (${record.year}) ${statusLabel}${specSummary} | CrossAdmit`;
  const reviewSnippet = record.review
    ? record.review.replace(/\s+/g, " ").slice(0, 150)
    : `${school} ${record.major} (${record.admissionType}) actual applicant profile${extraCountText}.`;
  const canonicalUrl = `${BASE_URL}/admissions/${encodeURIComponent(record.id)}`;

  return {
    title,
    description: `${school} (${record.university}) ${record.major} ${statusLabel}${specSummary}${extraCountText}. ${reviewSnippet}`,
    alternates: { canonical: canonicalUrl },
    keywords: [
      school,
      record.university,
      record.major,
      `${school} ${record.major}`,
      `${school} admissions stats`,
      `${school} ${record.status === "불합격" ? "rejected" : "accepted"}`,
      `${record.university} 합격 스펙`,
      "crossadmit",
    ].filter(Boolean),
    openGraph: {
      title,
      description: reviewSnippet,
      url: canonicalUrl,
      siteName: "CrossAdmit",
      type: "article",
    },
  };
}

export default async function AdmissionDetailPage({ params }: PageProps) {
  const resolvedParams = await Promise.resolve(params);
  const resolved = await resolveAdmissionById(resolvedParams.id);
  if (!resolved) {
    notFound();
  }
  const record = resolved.record;
  const allRecords = getAdmissionRecords();

  const allUnis = getUniversities();
  const { find: findUni } = buildUniLookup(allUnis);
  const primaryUniHint =
    findUni(record.universitySlug) ||
    findUni(record.university) ||
    findUni(record.universityEn);
  const allCrossSubs = getCrossAdmitSubmissions();
  const linkedCross =
    resolved.linkedCross ||
    findLinkedCrossAdmit(record.id, allCrossSubs, record, primaryUniHint?.slug);

  const primaryUni =
    primaryUniHint ||
    findUni(linkedCross?.registeredSlug);

  const reviewForMajorParse = record.review || linkedCross?.review || linkedCross?.quote || "";

  // Merge enrolled + all co-admitted schools (deduplicated, with official logos & per-school admitted majors)
  const offerSchools: ResolvedOfferSchool[] = [];
  const seenKeys = new Set<string>();

  const primaryKey = (primaryUni?.slug || record.university).toLowerCase();
  seenKeys.add(primaryKey);
  offerSchools.push({
    name: primaryUni
      ? primaryUni.region === "KR"
        ? primaryUni.name.ko
        : primaryUni.name.en
      : record.universityEn || record.university,
    enName: primaryUni?.region === "KR" ? primaryUni?.name.en || record.universityEn : undefined,
    shortName: primaryUni?.shortName || record.university.slice(0, 8),
    slug: primaryUni?.slug || record.universitySlug,
    color: primaryUni?.color || "#18181B",
    logoUrl: primaryUni?.logoUrl,
    country: primaryUni?.country,
    city: primaryUni?.city,
    countryCode: primaryUni?.countryCode,
    major: resolveSchoolMajor({
      admittedMajors: linkedCross?.admittedMajors,
      uni: primaryUni,
      rawName: record.university,
      explicitSlug: primaryUni?.slug || record.universitySlug,
      reviewText: reviewForMajorParse,
      isEnrolled: true,
      primaryMajor: record.major || linkedCross?.registeredMajor,
    }),
    isEnrolled: true,
  });

  const pushCoAdmit = (nameOrSlug?: string, explicitSlug?: string) => {
    const u = findUni(explicitSlug) || findUni(nameOrSlug);
    const displayName = u
      ? u.region === "KR"
        ? u.name.ko
        : u.name.en
      : (nameOrSlug || "").trim();
    if (!displayName) return;
    const key = (u?.slug || displayName).toLowerCase();
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    offerSchools.push({
      name: displayName,
      enName: u?.region === "KR" ? u?.name.en : undefined,
      shortName: u?.shortName || displayName.slice(0, 8),
      slug: u?.slug,
      color: u?.color || "#334155",
      logoUrl: u?.logoUrl,
      country: u?.country,
      city: u?.city,
      countryCode: u?.countryCode,
      major: resolveSchoolMajor({
        admittedMajors: linkedCross?.admittedMajors,
        uni: u,
        rawName: nameOrSlug,
        explicitSlug,
        reviewText: reviewForMajorParse,
        isEnrolled: false,
      }),
      isEnrolled: false,
    });
  };

  for (const name of record.alsoAdmitted || []) {
    pushCoAdmit(name);
  }
  if (linkedCross) {
    const names = linkedCross.admittedUniversities || [];
    const slugs = linkedCross.admittedSlugs || [];
    for (let i = 0; i < Math.max(names.length, slugs.length); i++) {
      pushCoAdmit(names[i], slugs[i]);
    }
  }

  const coAdmittedSchools = offerSchools.filter((s) => !s.isEnrolled);
  const isRejectedStatus = record.status === "불합격";
  const isWaitlistStatus = record.status === "대기";
  const isPositiveStatus = !isRejectedStatus && !isWaitlistStatus;
  const totalOfferCount = isPositiveStatus ? offerSchools.length : 0;

  const waitlistedResolved = Array.from(
    new Set([...(record.waitlistedSchools || []), ...(linkedCross?.waitlistedUniversities || [])])
  ).map((name) => {
    const u = findUni(name);
    return {
      name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : name,
      slug: u?.slug,
    };
  });
  const rejectedResolved = Array.from(
    new Set([...(record.rejectedSchools || []), ...(linkedCross?.rejectedUniversities || [])])
  ).map((name) => {
    const u = findUni(name);
    return {
      name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : name,
      slug: u?.slug,
    };
  });

  const username = record.username || "익명";
  const testScores = record.testScores;
  const formattedTestScore = formatTestScore(testScores?.type, testScores?.score);
  const gpa = record.gpa;
  const rawSpecialSkills = record.specialSkills || [];
  const scholarshipEntry =
    linkedCross?.specs?.scholarship ||
    rawSpecialSkills
      .find((sk) => /(?:grant|scholarship|full ride|full tuition|aid|gks|장학|\$\d)/i.test(sk))
      ?.replace(/^🏆\s*/, "");
  const activities = rawSpecialSkills.filter(
    (sk) => sk.replace(/^🏆\s*/, "") !== scholarshipEntry
  );
  const review = record.review || linkedCross?.review || "";
  const likes = record.likes || 0;
  const comments = record.comments || [];

  // Related real admissions (same school or co-admitted overlap, deduplicated, with logos)
  const relatedRecords: Array<{ rec: AdmissionRecord; uni?: UniversityProfile; offers: number }> = [];
  const seenRelated = new Set<string>([record.id]);
  for (const r of allRecords) {
    if (seenRelated.has(r.id)) continue;
    const sameSchool =
      (primaryUni?.slug && r.universitySlug === primaryUni.slug) ||
      r.university === record.university;
    if (!sameSchool) continue;
    seenRelated.add(r.id);
    const u = findUni(r.universitySlug) || findUni(r.university);
    relatedRecords.push({
      rec: r,
      uni: u,
      offers: 1 + (r.alsoAdmitted?.length || 0),
    });
    if (relatedRecords.length >= 6) break;
  }

  const parsedDate = record.createdAt ? new Date(record.createdAt) : null;
  const safePublishedIso =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : `${record.year || 2025}-01-01T00:00:00.000Z`;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${offerSchools[0].name} ${record.major} ${totalOfferCount >= 2 ? `${totalOfferCount}관왕 복수합격` : "합격"} 기록`,
    description: `${offerSchools[0].name} ${record.major} (${record.year}학년도 ${record.admissionType})${
      coAdmittedSchools.length > 0
        ? ` · 동시합격: ${coAdmittedSchools.map((s) => s.name).join(", ")}`
        : ""
    }`,
    author: { "@type": "Person", name: username },
    datePublished: safePublishedIso,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://crossadmit.com/admissions/${record.id}`,
    },
    about: {
      "@type": "EducationalOrganization",
      name: offerSchools[0].name,
      alternateName: offerSchools[0].enName,
    },
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <StructuredData data={structuredData} />

      {/* Top Navigation & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-stone-500">
          <Link
            href="/raw"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1.5 text-xs font-black text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>전체 로우 데이터</span>
          </Link>
          {primaryUni?.slug && (
            <Link
              href={`/raw?left=${encodeURIComponent(primaryUni.slug)}`}
              className="hover:text-[#111111] hover:underline"
            >
              {primaryUni.name.ko} 합격 기록 모음
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/crossadmit/register"
            className="nb-btn bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>내 합격 기록하기</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* MAIN CONTENT (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. PROUD OFFER SHOWCASE & ENROLLED HERO */}
          <section className="nb-box bg-white overflow-hidden">
            {/* Dark Status Ribbon */}
            <div className="bg-[#18181B] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isRejectedStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-500 text-white px-2.5 py-0.5 text-xs font-black">
                    <span>✕ 불합격 기록</span>
                  </span>
                ) : isWaitlistStatus ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <span>⏳ 대기 (WL) 기록</span>
                  </span>
                ) : totalOfferCount >= 2 ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{totalOfferCount}관왕 복수합격</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>합격 기록</span>
                  </span>
                )}
                <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-bold tabular">
                  {record.year}학년도
                </span>
                <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-bold">
                  {record.admissionType || "일반전형"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <LikeButton admissionId={record.id} initialLikes={likes} />
              </div>
            </div>

            {/* Primary Enrolled University Hero */}
            <div className="p-6 sm:p-8 border-b border-stone-200">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <UniversityEmblem
                  shortName={offerSchools[0].shortName}
                  color={offerSchools[0].color}
                  logoUrl={offerSchools[0].logoUrl}
                  countryCode={offerSchools[0].countryCode}
                  size="xl"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                        isRejectedStatus
                          ? "bg-rose-600 text-white"
                          : isWaitlistStatus
                          ? "bg-amber-500 text-white"
                          : "bg-[#18181B] text-[#FDE047]"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {record.status === "등록"
                          ? "최종 등록 대학"
                          : isRejectedStatus
                          ? "지원 불합격 대학"
                          : isWaitlistStatus
                          ? "지원 대기 (WL) 대학"
                          : "합격 대학"}
                      </span>
                    </span>
                    {scholarshipEntry && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#A3E635] border border-[#18181B] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
                        <Award className="w-3.5 h-3.5" />
                        <span>{scholarshipEntry}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
                      {offerSchools[0].name}
                    </h1>
                    {offerSchools[0].enName && (
                      <p className="text-sm font-semibold text-stone-500 mt-0.5">
                        {offerSchools[0].enName}
                        {offerSchools[0].city && offerSchools[0].country
                          ? ` · ${offerSchools[0].city}, ${offerSchools[0].country}`
                          : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs sm:text-sm">
                    <span className="rounded-lg bg-stone-100 border border-stone-200 px-2.5 py-1 font-black text-[#111111]">
                      전공: {record.major}
                    </span>
                    <span className="text-xs font-bold text-stone-400">
                      작성자: {username}
                    </span>
                    {offerSchools[0].slug && (
                      <Link
                        href={`/univ/${encodeURIComponent(offerSchools[0].slug)}`}
                        className="inline-flex items-center gap-1 text-xs font-black text-stone-600 hover:text-[#111111] hover:underline ml-auto"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>대학 라운지 →</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. ALL ADMITTED SCHOOLS TROPHY LOGO WALL (동시 합격 학교 로고 쫙 보기!) */}
            <div className="p-4 sm:p-8 bg-[#FAFAF9] border-b border-stone-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <h2 className="text-base sm:text-lg font-black text-[#111111]">
                    {isRejectedStatus
                      ? "지원 결과 (불합격)"
                      : isWaitlistStatus
                      ? "지원 결과 (대기 / Deferred)"
                      : totalOfferCount >= 2
                      ? `동시 합격한 전체 대학 (${totalOfferCount}개교)`
                      : "합격 대학"}
                  </h2>
                </div>
                {totalOfferCount >= 2 && (
                  <span className="text-xs font-bold text-stone-500">
                    다른 합격 대학 카드를 누르면 최종 선택 대학과의 VS 통계로 바로 이동합니다
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {offerSchools.map((school) => {
                  const vsHref =
                    !school.isEnrolled && offerSchools[0].slug && school.slug
                      ? `/vs/${encodeURIComponent(offerSchools[0].slug)}-vs-${encodeURIComponent(
                          school.slug
                        )}`
                      : school.slug
                      ? `/univ/${encodeURIComponent(school.slug)}`
                      : null;

                  const cardBody = (
                    <div
                      className={`h-full rounded-2xl p-3 sm:p-4 flex flex-col items-center text-center gap-2 transition ${
                        school.isEnrolled
                          ? "bg-white border-2 border-[#18181B] shadow-[3px_3px_0px_#18181B]"
                          : "bg-white border border-stone-200 hover:border-[#18181B] hover:shadow-[2px_2px_0px_#18181B]"
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            school.isEnrolled
                              ? "bg-[#18181B] text-[#FDE047]"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {school.isEnrolled ? "✓ 최종 선택" : "동시 합격"}
                        </span>
                        {school.countryCode && (
                          <span className="text-[10px] font-mono font-bold text-stone-400">
                            {school.countryCode}
                          </span>
                        )}
                      </div>

                      <UniversityEmblem
                        shortName={school.shortName}
                        color={school.color}
                        logoUrl={school.logoUrl}
                        countryCode={school.countryCode}
                        size="lg"
                      />

                      <div className="space-y-1 min-w-0 w-full">
                        <div className="text-sm font-black text-[#111111] leading-snug line-clamp-2">
                          {school.name}
                        </div>
                        {school.enName && (
                          <div className="text-[11px] font-semibold text-stone-400 truncate">
                            {school.enName}
                          </div>
                        )}
                        {school.major && (
                          <div className="pt-0.5">
                            <span
                              className={`inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-black border ${
                                school.isEnrolled
                                  ? "bg-[#FEF9C3] border-[#18181B] text-[#111111]"
                                  : "bg-sky-50 border-sky-200 text-sky-900"
                              }`}
                              title={school.major}
                            >
                              {school.major}
                            </span>
                          </div>
                        )}
                      </div>

                      {!school.isEnrolled && offerSchools[0].slug && school.slug && (
                        <div className="mt-auto pt-1 text-[11px] font-black text-stone-600 group-hover:text-[#111111]">
                          {offerSchools[0].shortName} vs {school.shortName} →
                        </div>
                      )}
                    </div>
                  );

                  return vsHref ? (
                    <Link key={school.name} href={vsHref} className="group block h-full">
                      {cardBody}
                    </Link>
                  ) : (
                    <div key={school.name} className="h-full">
                      {cardBody}
                    </div>
                  );
                })}
              </div>

              {(waitlistedResolved.length > 0 || rejectedResolved.length > 0) && (
                <div className="pt-4 border-t border-stone-200 space-y-2.5">
                  {waitlistedResolved.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-amber-800 mr-1">
                        ⏳ 대기 / Deferred ({waitlistedResolved.length}):
                      </span>
                      {waitlistedResolved.map((w) =>
                        w.slug ? (
                          <Link
                            key={`wl-${w.name}`}
                            href={`/raw?school=${encodeURIComponent(w.slug)}`}
                            className="rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900"
                          >
                            {w.name}
                          </Link>
                        ) : (
                          <span
                            key={`wl-${w.name}`}
                            className="rounded-md bg-amber-50 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900"
                          >
                            {w.name}
                          </span>
                        )
                      )}
                    </div>
                  )}
                  {rejectedResolved.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-rose-700 mr-1">
                        ✕ 불합격 ({rejectedResolved.length}):
                      </span>
                      {rejectedResolved.map((j) =>
                        j.slug ? (
                          <Link
                            key={`rej-${j.name}`}
                            href={`/raw?school=${encodeURIComponent(j.slug)}`}
                            className="rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-800"
                          >
                            {j.name}
                          </Link>
                        ) : (
                          <span
                            key={`rej-${j.name}`}
                            className="rounded-md bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-800"
                          >
                            {j.name}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. SPECS, SCORES, ACTIVITIES & REVIEW */}
            <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
              {/* Structured Spec Cards */}
              {(formattedTestScore ||
                gpa?.unweighted ||
                gpa?.weighted ||
                (gpa?.ap && gpa.ap.length > 0) ||
                gpa?.dualEnrollment ||
                scholarshipEntry) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formattedTestScore && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        TEST SCORE / 시험 성적
                      </div>
                      <div className="text-base font-black text-[#111111]">
                        {formattedTestScore}
                      </div>
                    </div>
                  )}

                  {(gpa?.unweighted || gpa?.weighted || gpa?.dualEnrollment) && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        GPA / 내신
                      </div>
                      <div className="text-base font-black text-[#111111] space-y-0.5">
                        {gpa?.unweighted && <div>{gpa.unweighted}</div>}
                        {gpa?.weighted && (
                          <div className="text-xs font-bold text-stone-600">
                            Weighted: {gpa.weighted}
                          </div>
                        )}
                        {gpa?.dualEnrollment && (
                          <div className="text-xs font-bold text-stone-600">
                            Dual Enrollment: {gpa.dualEnrollment}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {gpa?.ap && gpa.ap.length > 0 && (
                    <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-2">
                      <div className="text-[11px] font-mono font-black text-stone-500">
                        AP / IB / 심화 과목
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {gpa.ap.map((ap, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-xs font-bold text-stone-800"
                          >
                            {ap}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {scholarshipEntry && (
                    <div className="rounded-xl border border-lime-300 bg-lime-50 p-4 space-y-1">
                      <div className="text-[11px] font-mono font-black text-lime-800">
                        SCHOLARSHIP / 장학 · 재정보조
                      </div>
                      <div className="text-base font-black text-lime-950">
                        {scholarshipEntry}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Extracurriculars / Activities */}
              {activities.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono font-black text-stone-500">
                    EXTRACURRICULARS & HIGHLIGHTS / 주요 활동 · 특기
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {activities.map((item, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-stone-100 border border-stone-200 px-3 py-1.5 text-xs sm:text-sm font-semibold text-stone-800 leading-snug"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Review & Reason for Choosing */}
              {review && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono font-black text-stone-500">
                    SELECTION REASON & REVIEW / 후기 및 학교 선택 이유
                  </h3>
                  <div className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-5 text-sm sm:text-base font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                    {review}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Comments */}
          <AdmissionComments admissionId={record.id} comments={comments} />
        </div>

        {/* SIDEBAR (4 cols) */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 1. Direct VS Matchup Shortcuts from this student's co-admits */}
          {coAdmittedSchools.length > 0 && offerSchools[0].slug && (
            <section className="nb-box bg-white overflow-hidden">
              <div className="bg-[#18181B] text-[#FDE047] px-4 py-3 flex items-center gap-2 text-xs font-black">
                <BarChart3 className="w-4 h-4" />
                <span>이 합격자의 동시합격 VS 통계</span>
              </div>
              <div className="divide-y divide-stone-100">
                {coAdmittedSchools
                  .filter((s) => Boolean(s.slug))
                  .map((other) => (
                    <div key={other.slug} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <UniversityEmblem
                            shortName={offerSchools[0].shortName}
                            color={offerSchools[0].color}
                            logoUrl={offerSchools[0].logoUrl}
                            size="sm"
                          />
                          <span className="text-[10px] font-black text-stone-400">vs</span>
                          <UniversityEmblem
                            shortName={other.shortName}
                            color={other.color}
                            logoUrl={other.logoUrl}
                            size="sm"
                          />
                          <span className="text-xs font-black text-[#111111] truncate ml-1">
                            {offerSchools[0].shortName} vs {other.shortName}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/vs/${encodeURIComponent(
                            offerSchools[0].slug!
                          )}-vs-${encodeURIComponent(other.slug!)}`}
                          className="flex-1 text-center rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] py-1.5 text-[11px] font-black text-[#111111]"
                        >
                          VS 통계 보기
                        </Link>
                        <Link
                          href={`/raw?left=${encodeURIComponent(
                            offerSchools[0].slug!
                          )}&right=${encodeURIComponent(other.slug!)}`}
                          className="flex-1 text-center rounded-lg border border-stone-300 bg-white hover:bg-stone-100 py-1.5 text-[11px] font-bold text-stone-700"
                        >
                          로우 데이터 쫙 보기
                        </Link>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* 2. Same-University Real Admissions */}
          {relatedRecords.length > 0 && (
            <section className="nb-box bg-white overflow-hidden">
              <div className="px-4 py-3 bg-[#FAFAF9] border-b border-stone-200 flex items-center justify-between">
                <h2 className="text-xs font-black text-[#111111] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>{offerSchools[0].shortName} 다른 실제 합격 기록</span>
                </h2>
                {offerSchools[0].slug && (
                  <Link
                    href={`/raw?left=${encodeURIComponent(offerSchools[0].slug)}`}
                    className="text-[11px] font-black text-stone-500 hover:text-[#111111]"
                  >
                    전체 →
                  </Link>
                )}
              </div>
              <div className="divide-y divide-stone-100">
                {relatedRecords.map(({ rec, uni, offers }) => (
                  <Link
                    key={rec.id}
                    href={`/admissions/${encodeURIComponent(rec.id)}`}
                    className="flex items-start gap-2.5 p-3.5 hover:bg-stone-50 transition"
                  >
                    <UniversityEmblem
                      shortName={uni?.shortName || rec.university.slice(0, 6)}
                      color={uni?.color || "#18181B"}
                      logoUrl={uni?.logoUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-[#111111] truncate">
                          {rec.major}
                        </span>
                        <span className="text-[10px] font-black tabular text-stone-500 shrink-0">
                          {rec.year}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {offers >= 2 && (
                          <span className="rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.2 text-[10px] font-black text-[#111111]">
                            {offers}관왕
                          </span>
                        )}
                        <span className="rounded bg-stone-100 px-1.5 py-0.2 text-[10px] font-bold text-stone-600">
                          {rec.admissionType || "일반"}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 3. Contribute CTA */}
          <section className="nb-box bg-[#18181B] text-white p-5 space-y-3">
            <div className="text-sm font-black text-[#FDE047]">
              나도 복수합격 로고 트로피 보드 만들기
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              합격한 대학들과 최종 등록 대학을 익명으로 남기면 모든 대학 로고가 모인 나만의 합격 기록 페이지와 통계 카드가 자동 생성됩니다.
            </p>
            <Link
              href="/crossadmit/register"
              className="block text-center rounded-xl bg-[#A3E635] text-[#111111] py-2.5 text-xs font-black"
            >
              내 합격 기록 남기기 →
            </Link>
          </section>
        </aside>
      </div>
    </main>
  );
}
