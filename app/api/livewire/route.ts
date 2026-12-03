import { NextResponse } from "next/server";
import {
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  getUniversities,
} from "@/lib/dataStore";
import {
  fetchLiveCrossAdmitsFromSupabase,
  fetchLiveAdmissionsFromSupabase,
} from "@/lib/supabase";
import type {
  LocalizedText,
  UniversityProfile,
  WorldRegion,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "@/lib/types";

export type ProgramTrack = "undergrad" | "mba" | "grad" | "law" | "transfer" | "kr";
export type TestCategory = "SAT/ACT" | "GMAT/GRE" | "LSAT" | "KR" | "IB/AP" | "OTHER";

export interface LiveWireSchoolBadge {
  name: string;
  nameLocalized?: LocalizedText;
  slug?: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  region?: WorldRegion;
  country?: string;
  countryCode?: string;
  lat?: number;
  lng?: number;
}

export interface LiveWireSchoolFacet {
  slug: string;
  name: string;
  nameLocalized: LocalizedText;
  shortName: string;
  color: string;
  logoUrl?: string;
  region: WorldRegion;
  country: string;
  countryCode: string;
  city: string;
  lat: number;
  lng: number;
  count: number;
  enrolledCount: number;
  alsoAdmittedCount: number;
  yieldRate: number;
  coverPhotoUrl?: string;
}

export interface LiveWireRecord {
  id: string;
  detailHref: string;
  registeredUniversity: string;
  registeredNameLocalized?: LocalizedText;
  registeredSlug?: string;
  registeredShort: string;
  registeredColor: string;
  registeredLogoUrl?: string;
  registeredRegion: WorldRegion;
  registeredCountry: string;
  registeredCountryCode: string;
  registeredLat?: number;
  registeredLng?: number;
  major: string;
  alsoAdmitted: LiveWireSchoolBadge[];
  regions: WorldRegion[];
  offerCount: number;
  year: number;
  programTrack: ProgramTrack;
  admissionType: string;
  status: "등록" | "합격";
  gpa?: string;
  testScore?: string;
  testCategory?: TestCategory;
  apIb?: string;
  scholarship?: string;
  extracurriculars?: string[];
  review?: string;
  reasonTags?: string[];
  verified: boolean;
  sourceLabel: string;
  createdAt: string;
}

function classifyTrack(
  admissionType: string,
  major: string,
  region: string,
  subreddit?: string
): ProgramTrack {
  const combined = `${admissionType} ${major} ${subreddit || ""}`.toLowerCase();
  if (combined.includes("mba") || combined.includes("round 1") || combined.includes("round 2")) {
    return "mba";
  }
  if (combined.includes("law") || combined.includes("jd") || combined.includes("lsat")) {
    return "law";
  }
  if (combined.includes("transfer") || combined.includes("편입")) {
    return "transfer";
  }
  if (
    combined.includes("phd") ||
    combined.includes("grad") ||
    combined.includes("master") ||
    combined.includes("ms/") ||
    combined.includes("대학원")
  ) {
    return "grad";
  }
  if (region === "KR" || combined.includes("수시") || combined.includes("정시") || combined.includes("내신")) {
    return "kr";
  }
  return "undergrad";
}

function classifyTestCategory(testScore?: string, apIb?: string): TestCategory | undefined {
  const text = `${testScore || ""} ${apIb || ""}`.toLowerCase();
  if (!text.trim()) return undefined;
  if (/\b(?:sat|act)\b/.test(text)) return "SAT/ACT";
  if (/\b(?:gmat|gre)\b/.test(text)) return "GMAT/GRE";
  if (/\blsat\b/.test(text)) return "LSAT";
  if (/(?:수능|내신|언매|화작|확통|미적|기하|국어|수학|topik)/.test(text)) return "KR";
  if (/\b(?:ib|ap|a-level)\b/.test(text)) return "IB/AP";
  return "OTHER";
}

function findUni(
  nameOrSlug: string | undefined,
  bySlug: Map<string, UniversityProfile>,
  byName: Map<string, UniversityProfile>
): UniversityProfile | undefined {
  if (!nameOrSlug) return undefined;
  const key = nameOrSlug.trim().toLowerCase();
  return bySlug.get(key) || byName.get(key);
}

function buildUnifiedRecords(
  liveCrossSubs: CrossAdmitSubmission[] = [],
  liveAdmRecords: AdmissionRecord[] = []
): {
  records: LiveWireRecord[];
  schoolFacets: LiveWireSchoolFacet[];
  regionCounts: Record<string, number>;
  admissionTypeFacets: Array<{ label: string; count: number }>;
  topPairs: Array<{ pairSlug: string; leftShort: string; rightShort: string; leftName: string; rightName: string; count: number }>;
} {
  const universities = getUniversities();
  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();

  for (const u of universities) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
  }

  const localCrossSubs = getCrossAdmitSubmissions();
  const seenCrossIds = new Set(liveCrossSubs.map((s) => s.id));
  const crossSubs = [
    ...liveCrossSubs,
    ...localCrossSubs.filter((s) => !seenCrossIds.has(s.id)),
  ];

  const localAdmRecords = getAdmissionRecords();
  const seenAdmIds = new Set(liveAdmRecords.map((a) => a.id));
  const admRecords = [
    ...liveAdmRecords,
    ...localAdmRecords.filter((a) => !seenAdmIds.has(a.id)),
  ];
  const admById = new Map(admRecords.map((a) => [a.id, a]));

  const records: LiveWireRecord[] = [];
  const consumedAdmIds = new Set<string>();

  // 1. Multi-offer records from crossadmit.json
  for (const s of crossSubs) {
    const regUni =
      findUni(s.registeredSlug, bySlug, byName) ||
      findUni(s.registeredUniversity, bySlug, byName);

    let linkedAdmId: string | undefined;
    if (s.id.startsWith("pub-")) {
      const candidate = `pub-adm-${s.id.slice(4)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("legacy-ca-")) {
      const candidate = `legacy-adm-${s.id.slice(10)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("kr-dc-")) {
      const candidate = `kr-dc-adm-${s.id.slice(6)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("pub-kr-")) {
      const candidate = `pub-kr-adm-${s.id.slice(7)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("intl-")) {
      const candidate = `intl-adm-${s.id.slice(5)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("w4-")) {
      const candidate = `w4-adm-${s.id.slice(3)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("m5-")) {
      const candidate = `m5-adm-${s.id.slice(3)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("g7-")) {
      const candidate = `g7-adm-${s.id.slice(3)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("g8-")) {
      const candidate = `g8-adm-${s.id.slice(3)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("g9-")) {
      const candidate = `g9-adm-${s.id.slice(3)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("g10-")) {
      const candidate = `g10-adm-${s.id.slice(4)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("g11-")) {
      const candidate = `g11-adm-${s.id.slice(4)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    }

    const alsoList: LiveWireSchoolBadge[] = [];
    const seenAlso = new Set<string>();
    const regKey = (regUni?.slug || s.registeredUniversity).toLowerCase();
    seenAlso.add(regKey);

    const rawAdmitted = s.admittedUniversities || [];
    const rawSlugs = s.admittedSlugs || [];
    const regionSet = new Set<WorldRegion>();
    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(s.registeredUniversity) ? "KR" : "US");
    regionSet.add(regRegion);

    for (let i = 0; i < rawAdmitted.length; i++) {
      const aName = rawAdmitted[i];
      const aSlug = rawSlugs[i];
      const u = findUni(aSlug, bySlug, byName) || findUni(aName, bySlug, byName);
      const dedupKey = (u?.slug || aName).toLowerCase();
      if (seenAlso.has(dedupKey)) continue;
      seenAlso.add(dedupKey);
      if (u?.region) regionSet.add(u.region);
      alsoList.push({
        name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : aName,
        nameLocalized: u?.name,
        slug: u?.slug,
        shortName: u?.shortName || aName.slice(0, 8),
        color: u?.color || "#334155",
        logoUrl: u?.logoUrl,
        region: u?.region,
        country: u?.country,
        countryCode: u?.countryCode,
        lat: u?.lat,
        lng: u?.lng,
      });
    }

    const offerCount = 1 + alsoList.length;
    const admissionType = s.admissionType || (regRegion === "KR" ? "수시/정시" : "RD / Regular");
    const major = s.registeredMajor || "전공 미상";

    records.push({
      id: s.id,
      detailHref: linkedAdmId ? `/admissions/${linkedAdmId}` : `/card/${s.id}`,
      registeredUniversity: regUni
        ? regUni.region === "KR"
          ? regUni.name.ko
          : regUni.name.en
        : s.registeredUniversity,
      registeredNameLocalized: regUni?.name,
      registeredSlug: regUni?.slug || s.registeredSlug,
      registeredShort: regUni?.shortName || s.registeredUniversity.slice(0, 8),
      registeredColor: regUni?.color || "#111111",
      registeredLogoUrl: regUni?.logoUrl,
      registeredRegion: regRegion,
      registeredCountry: regUni?.country || (regRegion === "KR" ? "South Korea" : "United States"),
      registeredCountryCode: regUni?.countryCode || (regRegion === "KR" ? "KR" : "US"),
      registeredLat: regUni?.lat,
      registeredLng: regUni?.lng,
      major,
      alsoAdmitted: alsoList,
      regions: Array.from(regionSet),
      offerCount,
      year: s.year || 2025,
      programTrack: classifyTrack(admissionType, major, regRegion, s.subreddit),
      admissionType,
      status: "등록",
      gpa: s.specs?.gpa,
      testScore: s.specs?.testScore,
      testCategory: classifyTestCategory(s.specs?.testScore, s.specs?.apIb),
      apIb: s.specs?.apIb,
      scholarship: s.specs?.scholarship,
      extracurriculars: s.specs?.extracurriculars,
      review: s.review || (s.quote && !s.quote.includes("공개 입시 아카이브") ? s.quote : undefined),
      reasonTags: s.reasonTags,
      verified: Boolean(s.verified),
      sourceLabel: s.subreddit || (s.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Direct DB"),
      createdAt: s.createdAt,
    });
  }

  // 2. Non-duplicate records from all-admissions.json
  for (const a of admRecords) {
    if (consumedAdmIds.has(a.id)) continue;

    const regUni =
      findUni(a.universitySlug, bySlug, byName) ||
      findUni(a.university, bySlug, byName) ||
      findUni(a.universityEn, bySlug, byName);

    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(a.university) ? "KR" : "US");
    const regionSet = new Set<WorldRegion>([regRegion]);

    const alsoList: LiveWireSchoolBadge[] = [];
    const seenAlso = new Set<string>([(regUni?.slug || a.university).toLowerCase()]);
    for (const otherName of a.alsoAdmitted || []) {
      const u = findUni(otherName, bySlug, byName);
      const key = (u?.slug || otherName).toLowerCase();
      if (seenAlso.has(key)) continue;
      seenAlso.add(key);
      if (u?.region) regionSet.add(u.region);
      alsoList.push({
        name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : otherName,
        nameLocalized: u?.name,
        slug: u?.slug,
        shortName: u?.shortName || otherName.slice(0, 8),
        color: u?.color || "#334155",
        logoUrl: u?.logoUrl,
        region: u?.region,
        country: u?.country,
        countryCode: u?.countryCode,
        lat: u?.lat,
        lng: u?.lng,
      });
    }

    const scholarshipSkill = (a.specialSkills || []).find((sk) =>
      /(?:grant|scholarship|full ride|full tuition|gks|\$\d)/i.test(sk)
    );
    const apIb = a.gpa?.ap && a.gpa.ap.length > 0 ? a.gpa.ap.join(", ") : undefined;

    records.push({
      id: a.id,
      detailHref: `/admissions/${a.id}`,
      registeredUniversity: regUni
        ? regUni.region === "KR"
          ? regUni.name.ko
          : regUni.name.en
        : a.universityEn || a.university,
      registeredNameLocalized: regUni?.name,
      registeredSlug: regUni?.slug || a.universitySlug,
      registeredShort: regUni?.shortName || a.university.slice(0, 8),
      registeredColor: regUni?.color || "#111111",
      registeredLogoUrl: regUni?.logoUrl,
      registeredRegion: regRegion,
      registeredCountry: regUni?.country || (regRegion === "KR" ? "South Korea" : "United States"),
      registeredCountryCode: regUni?.countryCode || (regRegion === "KR" ? "KR" : "US"),
      registeredLat: regUni?.lat,
      registeredLng: regUni?.lng,
      major: a.major || "전공 미상",
      alsoAdmitted: alsoList,
      regions: Array.from(regionSet),
      offerCount: 1 + alsoList.length,
      year: a.year || 2024,
      programTrack: classifyTrack(a.admissionType || "", a.major || "", regRegion),
      admissionType: a.admissionType || "-",
      status: a.status === "등록" ? "등록" : "합격",
      gpa: a.gpa?.unweighted,
      testScore: a.testScores?.score,
      testCategory: classifyTestCategory(a.testScores?.score, apIb),
      apIb,
      scholarship: scholarshipSkill?.replace(/^🏆\s*/, ""),
      extracurriculars: (a.specialSkills || []).filter((sk) => sk !== scholarshipSkill).slice(0, 4),
      review: a.review && a.review.trim().length >= 12 ? a.review.trim() : undefined,
      verified: a.source === "verified",
      sourceLabel: a.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Global Archive",
      createdAt: typeof a.createdAt === "string" ? a.createdAt : new Date(a.createdAt).toISOString(),
    });
  }

  // Deduplicate repeated legacy template seed rows (ca-2027-* / adm-2027-*) so real unique records shine
  const dedupedRecords: LiveWireRecord[] = [];
  const seenTemplateKeys = new Set<string>();
  for (const r of records) {
    const isTemplateSeed = /^(?:ca|adm)-2027-/.test(r.id);
    if (isTemplateSeed) {
      const key = `${r.registeredSlug || r.registeredUniversity}|${r.major}|${(r.review || "").slice(0, 40)}`;
      if (seenTemplateKeys.has(key)) continue;
      seenTemplateKeys.add(key);
    }
    dedupedRecords.push(r);
  }
  records.length = 0;
  records.push(...dedupedRecords);

  records.sort((a, b) => {
    const isSeedA = /^(?:ca|adm)-2027-/.test(a.id) ? 1 : 0;
    const isSeedB = /^(?:ca|adm)-2027-/.test(b.id) ? 1 : 0;
    if (isSeedA !== isSeedB) return isSeedA - isSeedB;

    const score = (r: LiveWireRecord) =>
      (r.offerCount >= 3 ? 6 : r.offerCount === 2 ? 4 : 0) +
      (r.gpa || r.testScore ? 3 : 0) +
      (r.review ? 3 : 0) +
      (r.scholarship ? 2 : 0);
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return b.year - a.year;
  });

  // Build geo-enabled school facets & region counts
  const schoolCounts = new Map<string, LiveWireSchoolFacet>();
  const regionCounts: Record<string, number> = {
    ALL: records.length,
    KR: 0,
    US: 0,
    UK: 0,
    CA: 0,
    JP: 0,
    CN: 0,
    ASIA: 0,
    EU: 0,
    AU: 0,
  };
  const pairCounts = new Map<string, { pairSlug: string; leftShort: string; rightShort: string; leftName: string; rightName: string; count: number }>();
  const admissionTypeMap = new Map<string, number>();

  const touchFacet = (u: UniversityProfile, isEnrolled: boolean) => {
    let cur = schoolCounts.get(u.slug);
    if (!cur) {
      cur = {
        slug: u.slug,
        name: u.region === "KR" ? u.name.ko : u.name.en,
        nameLocalized: u.name,
        shortName: u.shortName,
        color: u.color,
        logoUrl: u.logoUrl,
        region: u.region,
        country: u.country,
        countryCode: u.countryCode,
        city: u.city,
        lat: u.lat,
        lng: u.lng,
        count: 0,
        enrolledCount: 0,
        alsoAdmittedCount: 0,
        yieldRate: u.yieldRate,
        coverPhotoUrl: u.coverPhotoUrl,
      };
      schoolCounts.set(u.slug, cur);
    }
    cur.count++;
    if (isEnrolled) cur.enrolledCount++;
    else cur.alsoAdmittedCount++;
  };

  for (const r of records) {
    if (r.admissionType && r.admissionType !== "-") {
      admissionTypeMap.set(r.admissionType, (admissionTypeMap.get(r.admissionType) || 0) + 1);
    }
    for (const reg of r.regions) {
      regionCounts[reg] = (regionCounts[reg] || 0) + 1;
    }
    if (r.registeredSlug) {
      const u = bySlug.get(r.registeredSlug);
      if (u) touchFacet(u, true);
    }
    for (const a of r.alsoAdmitted) {
      if (a.slug) {
        const u = bySlug.get(a.slug);
        if (u) touchFacet(u, false);
      }
      if (r.registeredSlug && a.slug && r.registeredSlug !== a.slug) {
        const [s1, s2] = [r.registeredSlug, a.slug].sort();
        const key = `${s1}-vs-${s2}`;
        const u1 = bySlug.get(s1);
        const u2 = bySlug.get(s2);
        if (u1 && u2) {
          const pc = pairCounts.get(key) || {
            pairSlug: key,
            leftShort: u1.shortName,
            rightShort: u2.shortName,
            leftName: u1.name.ko,
            rightName: u2.name.ko,
            count: 0,
          };
          pc.count++;
          pairCounts.set(key, pc);
        }
      }
    }
  }

  const schoolFacets = Array.from(schoolCounts.values()).sort((a, b) => b.count - a.count);
  const topPairs = Array.from(pairCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const admissionTypeFacets = Array.from(admissionTypeMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);

  return { records, schoolFacets, regionCounts, admissionTypeFacets, topPairs };
}

let cachedPayload: {
  at: number;
  data: ReturnType<typeof buildUnifiedRecords>;
} | null = null;

async function getUnifiedRecordsCached() {
  const now = Date.now();
  if (cachedPayload && now - cachedPayload.at < 20_000) {
    return cachedPayload.data;
  }
  const [liveCa, liveAdm] = await Promise.all([
    fetchLiveCrossAdmitsFromSupabase(),
    fetchLiveAdmissionsFromSupabase(),
  ]);
  const data = buildUnifiedRecords(liveCa, liveAdm);
  cachedPayload = { at: now, data };
  return data;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") || "full";

    const { records, schoolFacets, regionCounts, admissionTypeFacets, topPairs } =
      await getUnifiedRecordsCached();

    if (mode === "ticker") {
      const krRich = records
        .filter((r) => r.offerCount >= 2 && r.registeredRegion === "KR")
        .slice(0, 13);
      const globalRich = records
        .filter((r) => r.offerCount >= 2 && r.registeredRegion !== "KR" && (r.testScore || r.gpa || r.scholarship))
        .slice(0, 13);

      const tickerItems: Array<{
        id: string;
        href: string;
        offerCount: number;
        registeredShort: string;
        registeredName: string;
        registeredColor: string;
        major: string;
        alsoShorts: string[];
        specBadge: string;
        scholarship?: string;
        reviewSnippet?: string;
        year: number;
      }> = [];

      const maxLen = Math.max(krRich.length, globalRich.length);
      for (let i = 0; i < maxLen; i++) {
        for (const src of [krRich[i], globalRich[i]]) {
          if (!src) continue;
          const firstOtherSlug = src.alsoAdmitted.find((a) => a.slug)?.slug;
          const href =
            src.registeredSlug && firstOtherSlug
              ? `/vs/${src.registeredSlug}-vs-${firstOtherSlug}`
              : src.detailHref;
          tickerItems.push({
            id: src.id,
            href,
            offerCount: src.offerCount,
            registeredShort: src.registeredShort,
            registeredName: src.registeredUniversity,
            registeredColor: src.registeredColor,
            major: src.major,
            alsoShorts: src.alsoAdmitted.slice(0, 3).map((a) => a.shortName),
            specBadge: [src.gpa ? `GPA ${src.gpa}` : "", src.testScore || ""].filter(Boolean).join(" · "),
            scholarship: src.scholarship,
            reviewSnippet: src.review ? src.review.slice(0, 72) : undefined,
            year: src.year,
          });
        }
      }

      return NextResponse.json({
        success: true,
        totalRecords: records.length,
        multiOfferCount: records.filter((r) => r.offerCount >= 2).length,
        items: tickerItems.slice(0, 26),
      });
    }

    const schoolParam = (searchParams.get("school") || "").trim().toLowerCase();
    if (schoolParam) {
      const matched = records.filter(
        (r) =>
          r.registeredSlug?.toLowerCase() === schoolParam ||
          r.alsoAdmitted.some((a) => a.slug?.toLowerCase() === schoolParam)
      );
      const facetMap = new Map(schoolFacets.map((f) => [f.slug.toLowerCase(), f]));
      let enrolled = 0;
      let coAdmitOther = 0;
      const companionMap = new Map<string, number>();
      const typeMap = new Map<string, number>();

      for (const r of matched) {
        if (r.admissionType && r.admissionType !== "-") {
          typeMap.set(r.admissionType, (typeMap.get(r.admissionType) || 0) + 1);
        }
        if (r.registeredSlug?.toLowerCase() === schoolParam) {
          enrolled++;
          for (const a of r.alsoAdmitted) {
            const s = a.slug?.toLowerCase();
            if (s && s !== schoolParam) companionMap.set(s, (companionMap.get(s) || 0) + 1);
          }
        } else {
          coAdmitOther++;
          const rs = r.registeredSlug?.toLowerCase();
          if (rs && rs !== schoolParam) companionMap.set(rs, (companionMap.get(rs) || 0) + 1);
          for (const a of r.alsoAdmitted) {
            const s = a.slug?.toLowerCase();
            if (s && s !== schoolParam) companionMap.set(s, (companionMap.get(s) || 0) + 1);
          }
        }
      }

      const topCompanions = Array.from(companionMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([slugKey, count]) => {
          const f = facetMap.get(slugKey);
          return f
            ? {
                slug: f.slug,
                name: f.name,
                shortName: f.shortName,
                color: f.color,
                logoUrl: f.logoUrl,
                count,
              }
            : null;
        })
        .filter(Boolean);

      const schoolAdmissionTypes = Array.from(typeMap.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      return NextResponse.json({
        success: true,
        school: schoolParam,
        schoolStats: {
          total: matched.length,
          enrolled,
          coAdmitOther,
          topCompanions,
        },
        admissionTypeFacets: schoolAdmissionTypes,
        records: matched,
      });
    }

    return NextResponse.json({
      success: true,
      summary: {
        total: records.length,
        multi2Plus: records.filter((r) => r.offerCount >= 2).length,
        multi3Plus: records.filter((r) => r.offerCount >= 3).length,
        multi4Plus: records.filter((r) => r.offerCount >= 4).length,
        withSpecs: records.filter((r) => Boolean(r.gpa || r.testScore)).length,
        withReview: records.filter((r) => Boolean(r.review)).length,
        withScholarship: records.filter((r) => Boolean(r.scholarship)).length,
      },
      regionCounts,
      schoolFacets,
      admissionTypeFacets,
      topPairs,
      records,
    });
  } catch (err) {
    console.error("[GET /api/livewire]", err);
    return NextResponse.json({ success: false, error: "Failed to load LiveWire feed" }, { status: 500 });
  }
}
