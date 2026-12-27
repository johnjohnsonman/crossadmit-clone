import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAdmissionRecords,
  getCrossAdmitSubmissions,
  getUniversities,
} from "@/lib/dataStore";
import { resolveAdmissionById } from "@/lib/admissionLookup";
import { getDbEngageRecord, sanitizeDbComment } from "@/lib/dbEngageStore";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "@/lib/types";
import AdmissionDetailView, {
  type AdmissionDetailRelated,
  type AdmissionDetailSchool,
} from "@/components/admission/AdmissionDetailView";
import StructuredData from "@/components/StructuredData";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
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
  const offerSchools: AdmissionDetailSchool[] = [];
  const seenKeys = new Set<string>();

  const primaryKey = (primaryUni?.slug || record.university).toLowerCase();
  seenKeys.add(primaryKey);
  offerSchools.push({
    nameKo: primaryUni?.name.ko || record.university,
    nameEn: primaryUni?.name.en || record.universityEn || record.university,
    shortName: primaryUni?.shortName || record.university.slice(0, 8),
    slug: primaryUni?.slug || record.universitySlug,
    color: primaryUni?.color || "#18181B",
    logoUrl: primaryUni?.logoUrl,
    country: primaryUni?.country,
    city: primaryUni?.city,
    countryCode: primaryUni?.countryCode,
    region: primaryUni?.region,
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
    const rawFallback = (nameOrSlug || "").trim();
    if (!u && !rawFallback) return;
    const key = (u?.slug || rawFallback).toLowerCase();
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    offerSchools.push({
      nameKo: u?.name.ko || rawFallback,
      nameEn: u?.name.en || rawFallback,
      shortName: u?.shortName || rawFallback.slice(0, 8),
      slug: u?.slug,
      color: u?.color || "#334155",
      logoUrl: u?.logoUrl,
      country: u?.country,
      city: u?.city,
      countryCode: u?.countryCode,
      region: u?.region,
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
  const isAppliedStatus = record.status === "지원";
  const isPositiveStatus = !isRejectedStatus && !isWaitlistStatus && !isAppliedStatus;
  const totalOfferCount = isPositiveStatus ? offerSchools.length : 0;

  const waitlistedResolved = Array.from(
    new Set([...(record.waitlistedSchools || []), ...(linkedCross?.waitlistedUniversities || [])])
  ).map((name) => {
    const u = findUni(name);
    return {
      nameKo: u ? (u.region === "KR" ? u.name.ko : u.name.en) : name,
      nameEn: u?.name.en || name,
      slug: u?.slug,
    };
  });
  const appliedResolved = Array.from(
    new Set([...(record.appliedSchools || []), ...(linkedCross?.appliedUniversities || [])])
  ).map((name) => {
    const u = findUni(name);
    return {
      nameKo: u ? (u.region === "KR" ? u.name.ko : u.name.en) : name,
      nameEn: u?.name.en || name,
      slug: u?.slug,
    };
  });
  const rejectedResolved = Array.from(
    new Set([...(record.rejectedSchools || []), ...(linkedCross?.rejectedUniversities || [])])
  ).map((name) => {
    const u = findUni(name);
    return {
      nameKo: u ? (u.region === "KR" ? u.name.ko : u.name.en) : name,
      nameEn: u?.name.en || name,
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
  const liveEngage = await getDbEngageRecord(record.id, false);
  const likes = (record.likes || 0) + (liveEngage.likes || 0);
  const baseComments = record.comments || [];
  const seenCmt = new Set(baseComments.map((c) => c.id));
  const mergedComments = [
    ...baseComments,
    ...(liveEngage.comments || [])
      .filter((c) => !seenCmt.has(c.id))
      .map((c) => ({
        ...sanitizeDbComment(c),
        createdAt: new Date(c.createdAt),
      })),
  ];
  const comments = mergedComments;

  // Related real admissions (same school or co-admitted overlap, deduplicated, with logos)
  const relatedRecords: AdmissionDetailRelated[] = [];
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
      id: r.id,
      major: r.major,
      year: r.year,
      admissionType: r.admissionType || "일반",
      offers: 1 + (r.alsoAdmitted?.length || 0),
      shortName: u?.shortName || r.university.slice(0, 6),
      color: u?.color || "#18181B",
      logoUrl: u?.logoUrl,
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
    headline: `${offerSchools[0].nameEn} ${record.major} ${totalOfferCount >= 2 ? `${totalOfferCount}-Offer Cross-Admit` : "Admission"} Profile`,
    description: `${offerSchools[0].nameEn} ${record.major} (${record.year} ${record.admissionType})${
      coAdmittedSchools.length > 0
        ? ` · Co-Admitted: ${coAdmittedSchools.map((s) => s.nameEn).join(", ")}`
        : ""
    }`,
    author: { "@type": "Person", name: username },
    datePublished: safePublishedIso,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://www.crossadmit.com/admissions/${record.id}`,
    },
    about: {
      "@type": "EducationalOrganization",
      name: offerSchools[0].nameEn,
      alternateName: offerSchools[0].nameKo,
    },
  };

  return (
    <>
      <StructuredData data={structuredData} />
      <AdmissionDetailView
        recordId={record.id}
        isUserSubmitted={record.id.startsWith("user-ca-") || record.id.startsWith("user-adm-")}
        hasPassword={Boolean(record.hasPassword || linkedCross?.hasPassword)}
        primaryUniSlug={primaryUni?.slug}
        primaryUniNameKo={primaryUni?.name.ko}
        primaryUniNameEn={primaryUni?.name.en}
        status={record.status}
        year={record.year}
        admissionType={record.admissionType || ""}
        major={record.major}
        username={username}
        likes={likes}
        offerSchools={offerSchools}
        waitlistedResolved={waitlistedResolved}
        appliedResolved={appliedResolved}
        rejectedResolved={rejectedResolved}
        formattedTestScore={formattedTestScore}
        gpa={gpa}
        scholarshipEntry={scholarshipEntry}
        activities={activities}
        review={review}
        comments={comments}
        relatedRecords={relatedRecords}
      />
    </>
  );
}
