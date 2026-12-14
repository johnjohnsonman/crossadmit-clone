import { NextResponse } from "next/server";
import {
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  getUniversitiesLite,
  type UniversityLite,
} from "@/lib/dataStore";
import {
  fetchLiveCrossAdmitsFromSupabase,
  fetchLiveAdmissionsFromSupabase,
} from "@/lib/supabase";
import { buildHomeSsrSnapshot } from "@/lib/homeSnapshot";
import {
  SPECIAL_TRACKS,
  isSpecialTrackKey,
  matchesSpecialTrack,
  type SpecialTrackKey,
} from "@/lib/specialTracks";
import type {
  LocalizedText,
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
  major?: string;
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
  count: number; // Total applied (enrolled + admitted + waitlisted + rejected)
  enrolledCount: number;
  alsoAdmittedCount: number;
  waitlistedCount: number;
  rejectedCount: number;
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
  majorCategory?: string;
  alsoAdmitted: LiveWireSchoolBadge[];
  waitlistedSchools: LiveWireSchoolBadge[];
  rejectedSchools: LiveWireSchoolBadge[];
  regions: WorldRegion[];
  offerCount: number;
  year: number;
  programTrack: ProgramTrack;
  admissionType: string;
  status: "등록" | "합격" | "대기" | "불합격";
  gpa?: string;
  testScore?: string;
  testCategory?: TestCategory;
  apIb?: string;
  scholarship?: string;
  extracurriculars?: string[];
  review?: string;
  reasonTags?: string[];
  verified: boolean;
  isUserSubmitted?: boolean;
  sourceLabel: string;
  createdAt: string;
}

function classifyMajorCategory(major?: string): string {
  const m = (major || "").trim();
  if (!m || /전공\s*미상|undecided|unknown|general|미정/i.test(m)) return "기타/전공 미상";
  if (/한의예|한의학|한의대/i.test(m)) return "한의예·한의학";
  if (/치의예|치의학|치대/i.test(m)) return "치의예·치의학";
  if (/수의예|수의학|수의대|veterinary/i.test(m)) return "수의예·수의학";
  if (/약학|약대|pharmacy|pharmd/i.test(m)) return "약학·약대";
  if (/(?<![한치수])(?:의예|의대|의학과|의과대)|pre-?med|medicine|\bmd\b/i.test(m)) return "의예·의학";
  if (/간호|nursing|보건|public health|health/i.test(m)) return "간호·보건";
  if (/컴퓨터|컴공|전산|소프트웨어|인공지능|데이터|정보통신|사이버|computer|software|\bcs\b|eecs|data\s*science|\bai\b|informatics/i.test(m)) return "컴퓨터·SW·AI";
  if (/전기|전자|반도체|통신|로봇|electrical|electronic|\bece\b|semiconductor/i.test(m)) return "전기·전자·반도체";
  if (/기계|항공|우주|조선|해양|산업공|메카트로닉스|mechanical|aerospace|industrial|naval|ocean/i.test(m)) return "기계·항공·산업";
  if (/화학공|화생공|신소재|재료|건축|토목|건설|환경|에너지|원자핵|chemical|materials|civil|architecture|engineering/i.test(m)) return "화공·신소재·건축";
  if (/생명|생물|바이오|뇌과학|biology|biochem|neuroscience|biomedical|bioeng/i.test(m)) return "생명·바이오";
  if (/수학|수리|통계|물리|화학|math|stat|physics|chemistry|actuarial/i.test(m)) return "수학·통계·자연과학";
  if (/경영|경제|금융|회계|무역|물류|business|econ|finance|mba|accounting|management|marketing|commerce/i.test(m)) return "경영·경제·금융";
  if (/법학|로스쿨|law|\bjd\b|legal/i.test(m)) return "법학·로스쿨";
  if (/교육|사범|초등|education/i.test(m)) return "교육·사범·교대";
  if (/심리|정치|외교|행정|사회|철학|사학|국문|영문|언어|국제|미디어|언론|자유전공|psych|poli|international|policy|history|philosophy|english|comm|journalism|sociology/i.test(m)) return "인문·사회·정치·심리";
  if (/디자인|미술|음악|영상|연극|예술|art|design|music|film|theater/i.test(m)) return "예술·디자인·미디어";
  return "기타/전공 미상";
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
  bySlug: Map<string, UniversityLite>,
  byName: Map<string, UniversityLite>
): UniversityLite | undefined {
  if (!nameOrSlug) return undefined;
  const key = nameOrSlug.trim().toLowerCase();
  return bySlug.get(key) || byName.get(key);
}

interface UnifiedDataset {
  records: LiveWireRecord[];
  schoolFacets: LiveWireSchoolFacet[];
  facetBySlug: Map<string, LiveWireSchoolFacet>;
  bySchoolSlug: Map<string, LiveWireRecord[]>;
  byRegion: Map<string, LiveWireRecord[]>;
  regionCounts: Record<string, number>;
  admissionTypeFacets: Array<{ label: string; count: number }>;
  majorFacets: Array<{ label: string; count: number }>;
  topPairs: Array<{ pairSlug: string; leftShort: string; rightShort: string; leftName: string; rightName: string; count: number }>;
  summary: {
    total: number;
    multi2Plus: number;
    multi3Plus: number;
    multi4Plus: number;
    withSpecs: number;
    withReview: number;
    withScholarship: number;
    withRejected: number;
    withWaitlisted: number;
  };
  availableYears: number[];
  specialTrackCounts: Record<SpecialTrackKey, number>;
}

function buildUnifiedRecords(
  liveCrossSubs: CrossAdmitSubmission[] = [],
  liveAdmRecords: AdmissionRecord[] = []
): UnifiedDataset {
  const universities = getUniversitiesLite();
  const bySlug = new Map<string, UniversityLite>();
  const byName = new Map<string, UniversityLite>();

  for (const u of universities) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) byName.set(stripped, u);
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
  const nowMs = Date.now();
  const sanitizeCreatedAt = (raw: string | Date | undefined, isUser: boolean): string => {
    const str = typeof raw === "string" ? raw : raw instanceof Date ? raw.toISOString() : "2025-03-01T00:00:00.000Z";
    if (isUser) return str;
    const ms = new Date(str).getTime();
    if (!Number.isFinite(ms) || ms > nowMs) {
      return "2026-03-15T09:00:00.000Z";
    }
    return str;
  };

  const toBadgeList = (
    names: string[] | undefined,
    slugs: string[] | undefined,
    excludeKeys: Set<string>,
    regionSet: Set<WorldRegion>,
    admittedMajors?: Record<string, string>
  ): LiveWireSchoolBadge[] => {
    const out: LiveWireSchoolBadge[] = [];
    const seen = new Set<string>(excludeKeys);
    const list = names || [];
    const slugList = slugs || [];
    let majorLookup: Map<string, string> | null = null;
    if (admittedMajors && typeof admittedMajors === "object") {
      majorLookup = new Map();
      for (const [k, v] of Object.entries(admittedMajors)) {
        const val = (v || "").trim();
        if (!val || /^(전공\s*미상|미정|undecided|unknown|-)$/i.test(val)) continue;
        const lk = k.trim().toLowerCase();
        majorLookup.set(lk, val);
        const stripped = lk.replace(/\([^)]*캠\)$/, "").trim();
        if (stripped && !majorLookup.has(stripped)) majorLookup.set(stripped, val);
      }
    }
    for (let i = 0; i < list.length; i++) {
      const nm = list[i];
      const sl = slugList[i];
      const u = findUni(sl, bySlug, byName) || findUni(nm, bySlug, byName);
      const dedupKey = (u?.slug || nm).toLowerCase();
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      if (u?.region) regionSet.add(u.region);
      let badgeMajor: string | undefined;
      if (majorLookup) {
        const keys = [
          nm,
          sl,
          u?.name.ko,
          u?.name.ko?.replace(/\([^)]*캠\)$/, "").trim(),
          u?.name.en,
          u?.shortName,
          u?.slug,
        ];
        for (const k of keys) {
          if (!k) continue;
          const hit = majorLookup.get(k.trim().toLowerCase());
          if (hit) {
            badgeMajor = hit;
            break;
          }
        }
      }
      out.push({
        name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : nm,
        nameLocalized: u?.name,
        slug: u?.slug,
        shortName: u?.shortName || nm.slice(0, 8),
        color: u?.color || "#334155",
        logoUrl: u?.logoUrl,
        major: badgeMajor,
        region: u?.region,
        country: u?.country,
        countryCode: u?.countryCode,
        lat: u?.lat,
        lng: u?.lng,
      });
    }
    return out;
  };

  // 1. Multi-offer records from crossadmit.json
  for (const s of crossSubs) {
    const regUni =
      findUni(s.registeredSlug, bySlug, byName) ||
      findUni(s.registeredUniversity, bySlug, byName);

    let linkedAdmId: string | undefined;
    if (s.id.includes("-ca-")) {
      const candidate = s.id.replace("-ca-", "-adm-");
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("ca-")) {
      const c1 = `adm-${s.id}`;
      const c2 = `adm-${s.id.slice(3)}`;
      if (admById.has(c1)) {
        linkedAdmId = c1;
        consumedAdmIds.add(c1);
      } else if (admById.has(c2)) {
        linkedAdmId = c2;
        consumedAdmIds.add(c2);
      }
    } else if (s.id.startsWith("legacy-ca-")) {
      const candidate = `legacy-adm-${s.id.slice(10)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("kr-snumed-")) {
      const candidate = `kr-snumed-adm-${s.id.slice(10)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("kr-snuyon-")) {
      const candidate = `kr-snuyon-adm-${s.id.slice(10)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("kr-snuku-")) {
      const candidate = `kr-snuku-adm-${s.id.slice(9)}`;
      if (admById.has(candidate)) {
        linkedAdmId = candidate;
        consumedAdmIds.add(candidate);
      }
    } else if (s.id.startsWith("kr-reg-")) {
      const candidate = `kr-reg-adm-${s.id.slice(7)}`;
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
    } else {
      const m = s.id.match(/^([a-z0-9]+)-(.+)$/i);
      if (m) {
        const candidate = `${m[1]}-adm-${m[2]}`;
        if (admById.has(candidate)) {
          linkedAdmId = candidate;
          consumedAdmIds.add(candidate);
        }
      }
    }

    const regKey = (regUni?.slug || s.registeredUniversity).toLowerCase();
    const regionSet = new Set<WorldRegion>();
    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(s.registeredUniversity) ? "KR" : "US");
    regionSet.add(regRegion);

    const alsoList = toBadgeList(
      s.admittedUniversities,
      s.admittedSlugs,
      new Set([regKey]),
      regionSet,
      s.admittedMajors
    );
    const admittedKeys = new Set<string>([regKey, ...alsoList.map((b) => (b.slug || b.name).toLowerCase())]);
    const waitlistedList = toBadgeList(s.waitlistedUniversities, s.waitlistedSlugs, admittedKeys, regionSet);
    const rejectedList = toBadgeList(
      s.rejectedUniversities,
      s.rejectedSlugs,
      new Set([...admittedKeys, ...waitlistedList.map((b) => (b.slug || b.name).toLowerCase())]),
      regionSet
    );

    const offerCount = 1 + alsoList.length;
    const admissionType = s.admissionType || (regRegion === "KR" ? "수시/정시" : "RD / Regular");
    const major = s.registeredMajor || "전공 미상";

    records.push({
      id: s.id,
      detailHref: `/admissions/${encodeURIComponent(linkedAdmId || s.id)}`,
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
      majorCategory: classifyMajorCategory(major),
      alsoAdmitted: alsoList,
      waitlistedSchools: waitlistedList,
      rejectedSchools: rejectedList,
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
      isUserSubmitted: seenCrossIds.has(s.id) || s.id.startsWith("user-ca-"),
      sourceLabel: s.subreddit || (s.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Direct DB"),
      createdAt: sanitizeCreatedAt(
        s.createdAt,
        seenCrossIds.has(s.id) || s.id.startsWith("user-ca-")
      ),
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
    const primaryKey = (regUni?.slug || a.university).toLowerCase();

    const recStatus: "등록" | "합격" | "대기" | "불합격" =
      a.status === "등록" || a.status === "대기" || a.status === "불합격" ? a.status : "합격";
    const isPositivePrimary = recStatus === "등록" || recStatus === "합격";

    const alsoList = isPositivePrimary
      ? toBadgeList(a.alsoAdmitted, undefined, new Set([primaryKey]), regionSet)
      : [];
    const admittedKeys = isPositivePrimary
      ? new Set<string>([primaryKey, ...alsoList.map((b) => (b.slug || b.name).toLowerCase())])
      : new Set<string>();
    const waitlistedList = toBadgeList(a.waitlistedSchools, undefined, admittedKeys, regionSet);
    const rejectedList = toBadgeList(
      a.rejectedSchools,
      undefined,
      new Set([...admittedKeys, ...waitlistedList.map((b) => (b.slug || b.name).toLowerCase())]),
      regionSet
    );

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
      majorCategory: classifyMajorCategory(a.major),
      alsoAdmitted: alsoList,
      waitlistedSchools: waitlistedList,
      rejectedSchools: rejectedList,
      regions: Array.from(regionSet),
      offerCount: isPositivePrimary ? 1 + alsoList.length : 0,
      year: a.year || 2024,
      programTrack: classifyTrack(a.admissionType || "", a.major || "", regRegion),
      admissionType: a.admissionType || "-",
      status: recStatus,
      gpa: a.gpa?.unweighted,
      testScore: a.testScores?.score,
      testCategory: classifyTestCategory(a.testScores?.score, apIb),
      apIb,
      scholarship: scholarshipSkill?.replace(/^🏆\s*/, ""),
      extracurriculars: (a.specialSkills || []).filter((sk) => sk !== scholarshipSkill).slice(0, 4),
      review: a.review && a.review.trim().length >= 12 ? a.review.trim() : undefined,
      verified: a.source === "verified",
      isUserSubmitted: seenAdmIds.has(a.id) || a.id.startsWith("user-adm-") || a.source === "user",
      sourceLabel: a.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Global Archive",
      createdAt: sanitizeCreatedAt(
        a.createdAt,
        seenAdmIds.has(a.id) || a.id.startsWith("user-adm-") || a.source === "user"
      ),
    });
  }

  // Deduplicate repeated legacy template seed rows (ca-2027-* / adm-2027-*) so real unique records shine
  const dedupedRecords: LiveWireRecord[] = [];
  const seenTemplateKeys = new Set<string>();
  for (const r of records) {
    const isTemplateSeed = !r.isUserSubmitted && /^(?:ca|adm)-2027-/.test(r.id);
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
    const isSeedA = !a.isUserSubmitted && /^(?:ca|adm)-2027-/.test(a.id) ? 1 : 0;
    const isSeedB = !b.isUserSubmitted && /^(?:ca|adm)-2027-/.test(b.id) ? 1 : 0;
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
  const majorCategoryMap = new Map<string, number>();

  const touchFacet = (
    u: UniversityLite,
    role: "enrolled" | "admitted" | "waitlisted" | "rejected"
  ) => {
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
        waitlistedCount: 0,
        rejectedCount: 0,
        yieldRate: u.yieldRate,
        coverPhotoUrl: u.coverPhotoUrl,
      };
      schoolCounts.set(u.slug, cur);
    }
    cur.count++;
    if (role === "enrolled") cur.enrolledCount++;
    else if (role === "admitted") cur.alsoAdmittedCount++;
    else if (role === "waitlisted") cur.waitlistedCount++;
    else cur.rejectedCount++;
  };

  const bySchoolSlug = new Map<string, LiveWireRecord[]>();
  const byRegion = new Map<string, LiveWireRecord[]>();
  const yearSet = new Set<number>();
  const specialTrackCounts: Record<SpecialTrackKey, number> = {
    law: 0,
    mba: 0,
    med: 0,
    dent: 0,
    pharm: 0,
    oriental: 0,
    vet: 0,
    grad: 0,
  };
  let multi2Plus = 0;
  let multi3Plus = 0;
  let multi4Plus = 0;
  let withSpecs = 0;
  let withReview = 0;
  let withScholarship = 0;
  let withRejected = 0;
  let withWaitlisted = 0;

  for (const r of records) {
    if (r.year) yearSet.add(r.year);
    if (r.offerCount >= 2) multi2Plus++;
    if (r.offerCount >= 3) multi3Plus++;
    if (r.offerCount >= 4) multi4Plus++;
    if (r.gpa || r.testScore) withSpecs++;
    if (r.review) withReview++;
    if (r.scholarship) withScholarship++;
    if (r.status === "불합격" || r.rejectedSchools.length > 0) withRejected++;
    if (r.status === "대기" || r.waitlistedSchools.length > 0) withWaitlisted++;

    for (const tr of SPECIAL_TRACKS) {
      if (matchesSpecialTrack(r, tr.key)) specialTrackCounts[tr.key]++;
    }

    if (r.admissionType && r.admissionType !== "-") {
      admissionTypeMap.set(r.admissionType, (admissionTypeMap.get(r.admissionType) || 0) + 1);
    }
    if (r.majorCategory && r.majorCategory !== "기타/전공 미상") {
      majorCategoryMap.set(r.majorCategory, (majorCategoryMap.get(r.majorCategory) || 0) + 1);
    }

    let addedEu = false;
    for (const reg of r.regions) {
      regionCounts[reg] = (regionCounts[reg] || 0) + 1;
      let rArr = byRegion.get(reg);
      if (!rArr) {
        rArr = [];
        byRegion.set(reg, rArr);
      }
      rArr.push(r);
      if (reg === "EU") addedEu = true;
    }
    if (!addedEu && r.regions.includes("UK")) {
      let euArr = byRegion.get("EU");
      if (!euArr) {
        euArr = [];
        byRegion.set("EU", euArr);
      }
      euArr.push(r);
    }

    const touchedInRow = new Set<string>();
    if (r.registeredSlug) {
      const u = bySlug.get(r.registeredSlug.toLowerCase());
      if (u) {
        const primaryRole =
          r.status === "등록"
            ? "enrolled"
            : r.status === "합격"
            ? "admitted"
            : r.status === "대기"
            ? "waitlisted"
            : "rejected";
        touchFacet(u, primaryRole);
        touchedInRow.add(u.slug);
      } else {
        touchedInRow.add(r.registeredSlug.toLowerCase());
      }
    }
    for (const a of r.alsoAdmitted) {
      if (a.slug && !touchedInRow.has(a.slug)) {
        const u = bySlug.get(a.slug.toLowerCase());
        if (u) {
          touchFacet(u, "admitted");
          touchedInRow.add(u.slug);
        } else {
          touchedInRow.add(a.slug.toLowerCase());
        }
      }
      if (r.registeredSlug && a.slug && r.registeredSlug !== a.slug && (r.status === "등록" || r.status === "합격")) {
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
    for (const w of r.waitlistedSchools) {
      if (w.slug && !touchedInRow.has(w.slug)) {
        const u = bySlug.get(w.slug.toLowerCase());
        if (u) {
          touchFacet(u, "waitlisted");
          touchedInRow.add(u.slug);
        } else {
          touchedInRow.add(w.slug.toLowerCase());
        }
      }
    }
    for (const j of r.rejectedSchools) {
      if (j.slug && !touchedInRow.has(j.slug)) {
        const u = bySlug.get(j.slug.toLowerCase());
        if (u) {
          touchFacet(u, "rejected");
          touchedInRow.add(u.slug);
        } else {
          touchedInRow.add(j.slug.toLowerCase());
        }
      }
    }

    for (const slug of touchedInRow) {
      const sk = slug.toLowerCase();
      let arr = bySchoolSlug.get(sk);
      if (!arr) {
        arr = [];
        bySchoolSlug.set(sk, arr);
      }
      arr.push(r);
    }
  }

  const schoolFacets = Array.from(schoolCounts.values()).sort((a, b) => b.count - a.count);
  const facetBySlug = new Map<string, LiveWireSchoolFacet>();
  for (const f of schoolFacets) {
    facetBySlug.set(f.slug.toLowerCase(), f);
  }
  const topPairs = Array.from(pairCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const admissionTypeFacets = Array.from(admissionTypeMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);
  const majorFacets = Array.from(majorCategoryMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  const summary = {
    total: records.length,
    multi2Plus,
    multi3Plus,
    multi4Plus,
    withSpecs,
    withReview,
    withScholarship,
    withRejected,
    withWaitlisted,
  };

  return {
    records,
    schoolFacets,
    facetBySlug,
    bySchoolSlug,
    byRegion,
    regionCounts,
    admissionTypeFacets,
    majorFacets,
    topPairs,
    summary,
    availableYears,
    specialTrackCounts,
  };
}

let baseDatasetCache: UnifiedDataset | null = null;
let liveDatasetCache: {
  at: number;
  sig: string;
  data: UnifiedDataset;
} | null = null;

const searchTextCache = new WeakMap<LiveWireRecord, string>();

const CDN_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
};

const SCHOOL_ALIASES: Record<string, string[]> = {
  snu: ["서울대", "설대", "snu", "seoul national"],
  yonsei: ["연세대", "연대", "yonsei"],
  korea: ["고려대", "고대", "korea", "ku"],
  skku: ["성균관대", "성대", "skku", "sungkyunkwan"],
  hanyang: ["한양대", "한대", "hanyang", "hyu"],
  sogang: ["서강대", "서강", "sogang"],
  cau: ["중앙대", "중대", "cau", "chung-ang"],
  khu: ["경희대", "경희", "khu", "kyung hee"],
  hufs: ["한국외대", "외대", "hufs"],
  uos: ["서울시립대", "시립대", "uos"],
  konkuk: ["건국대", "건대", "konkuk"],
  dongguk: ["동국대", "동대", "dongguk"],
  hongik: ["홍익대", "홍대", "hongik"],
  ewha: ["이화여대", "이대", "ewha"],
  sookmyung: ["숙명여대", "숙대", "sookmyung"],
  kaist: ["카이스트", "과기원", "kaist"],
  postech: ["포스텍", "포항공대", "포공", "postech"],
  gist: ["지스트", "광주과기원", "gist"],
  dgist: ["디지스트", "대구과기원", "dgist"],
  unist: ["유니스트", "울산과기원", "unist"],
  ajou: ["아주대", "ajou"],
  inha: ["인하대", "inha"],
  knu: ["경북대", "경대", "knu"],
  pnu: ["부산대", "부대", "pnu"],
  "uc-berkeley": ["버클리", "ucb", "berkeley", "uc berkeley"],
  ucla: ["유씨엘에이", "ucla"],
  usc: ["남가주", "usc", "southern california"],
  harvard: ["하버드", "harvard"],
  stanford: ["스탠포드", "스탠퍼드", "stanford"],
  mit: ["엠아이티", "mit"],
  upenn: ["유펜", "펜실베이니아", "upenn", "penn"],
  columbia: ["컬럼비아", "콜롬비아", "columbia"],
  cornell: ["코넬", "cornell"],
  nyu: ["뉴욕대", "nyu"],
  utokyo: ["도쿄대", "동경대", "utokyo"],
  kyoto: ["교토대", "kyoto"],
};

function getSchoolRoleInRecord(
  r: LiveWireRecord,
  slug: string
): "ENROLLED" | "ADMITTED" | "WAITLISTED" | "REJECTED" | null {
  if (!slug || slug === "ALL") return null;
  const sl = slug.toLowerCase();
  if (r.registeredSlug?.toLowerCase() === sl) {
    if (r.status === "등록") return "ENROLLED";
    if (r.status === "대기") return "WAITLISTED";
    if (r.status === "불합격") return "REJECTED";
    return "ADMITTED";
  }
  if (r.alsoAdmitted.some((a) => a.slug?.toLowerCase() === sl)) return "ADMITTED";
  if ((r.waitlistedSchools || []).some((w) => w.slug?.toLowerCase() === sl)) return "WAITLISTED";
  if ((r.rejectedSchools || []).some((j) => j.slug?.toLowerCase() === sl)) return "REJECTED";
  return null;
}

function getRecordSearchText(r: LiveWireRecord): string {
  let cached = searchTextCache.get(r);
  if (cached !== undefined) return cached;
  cached = [
    r.registeredUniversity,
    r.registeredShort,
    r.registeredCountry,
    r.major,
    r.admissionType,
    r.gpa || "",
    r.testScore || "",
    r.scholarship || "",
    r.review || "",
    ...r.alsoAdmitted.map((a) => `${a.name} ${a.shortName}`),
    ...(r.waitlistedSchools || []).map((w) => `${w.name} ${w.shortName}`),
    ...(r.rejectedSchools || []).map((j) => `${j.name} ${j.shortName}`),
    ...(r.extracurriculars || []),
  ]
    .join(" ")
    .toLowerCase();
  searchTextCache.set(r, cached);
  return cached;
}

async function getUnifiedRecordsCached(forceFresh = false): Promise<UnifiedDataset> {
  const now = Date.now();
  if (!forceFresh && liveDatasetCache && now - liveDatasetCache.at < 120_000) {
    return liveDatasetCache.data;
  }

  const [liveCa, liveAdm] = await Promise.all([
    fetchLiveCrossAdmitsFromSupabase(forceFresh),
    fetchLiveAdmissionsFromSupabase(forceFresh),
  ]);

  const sig = `${liveCa.length}:${liveCa[0]?.id || ""}|${liveAdm.length}:${liveAdm[0]?.id || ""}`;

  // If live Supabase rows haven't changed since last build, reuse existing index immediately!
  if (!forceFresh && liveDatasetCache && liveDatasetCache.sig === sig) {
    liveDatasetCache.at = now;
    return liveDatasetCache.data;
  }

  // If no live Supabase rows exist, build & reuse the immutable local base cache once per Lambda lifetime
  if (liveCa.length === 0 && liveAdm.length === 0) {
    if (!baseDatasetCache) {
      baseDatasetCache = buildUnifiedRecords([], []);
    }
    liveDatasetCache = { at: now, sig, data: baseDatasetCache };
    return baseDatasetCache;
  }

  const data = buildUnifiedRecords(liveCa, liveAdm);
  liveDatasetCache = { at: now, sig, data };
  return data;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") || "full";
    const forceFresh = searchParams.get("fresh") === "1";
    const respHeaders = forceFresh
      ? { "Cache-Control": "no-store, max-age=0" }
      : CDN_HEADERS;

    // Ultra-fast path (<15ms cold, <1ms warm): ticker & featured bypass building all 83,000+ unified rows!
    if (mode === "ticker") {
      const snap = buildHomeSsrSnapshot();
      const krRich = snap.featuredRecords
        .filter((r) => r.offerCount >= 2 && r.registeredRegion === "KR")
        .slice(0, 13);
      const globalRich = snap.featuredRecords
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

      return NextResponse.json(
        {
          success: true,
          totalRecords: snap.totalRawCount,
          multiOfferCount: snap.multiOfferCount,
          items: tickerItems.slice(0, 26),
        },
        { headers: CDN_HEADERS }
      );
    }

    if (mode === "featured") {
      const snap = buildHomeSsrSnapshot();
      return NextResponse.json(
        {
          success: true,
          summary: {
            total: snap.totalRawCount,
            multi2Plus: snap.multiOfferCount,
          },
          records: snap.featuredRecords,
        },
        { headers: CDN_HEADERS }
      );
    }

    const dataset = await getUnifiedRecordsCached(forceFresh);
    const {
      records,
      schoolFacets,
      facetBySlug,
      bySchoolSlug,
      byRegion,
      regionCounts,
      admissionTypeFacets,
      majorFacets,
      topPairs,
      summary,
      availableYears,
      specialTrackCounts,
    } = dataset;

    // Fast Server-Side Filtered + Paginated Query Mode (used by /raw and /admissions — ~30-120KB CDN-cached!)
    if (mode === "query") {
      const schoolsParam = (searchParams.get("schools") || "").trim();
      const selectedSchools = schoolsParam
        ? Array.from(
            new Set(
              schoolsParam
                .split(",")
                .map((s) => s.trim().toLowerCase())
                .filter((s) => Boolean(s) && s !== "all")
            )
          )
        : [];
      const singleRoleFilter = (searchParams.get("singleRole") || "ALL").toUpperCase();
      const pairChoiceSide = (searchParams.get("pairSide") || "ALL").toUpperCase();
      const trackParam = searchParams.get("track");
      const trackFilter: SpecialTrackKey | "ALL" = isSpecialTrackKey(trackParam)
        ? (trackParam.toLowerCase() as SpecialTrackKey)
        : "ALL";
      const programTrack = (searchParams.get("programTrack") || "ALL").toLowerCase();
      const testFilter = searchParams.get("test") || "ALL";
      const regionFilter = (searchParams.get("region") || "ALL").toUpperCase();
      const offerFilter = searchParams.get("offers") || "ALL";
      const outcomeFilter = (searchParams.get("outcome") || "ALL").toUpperCase();
      const yearFilter = searchParams.get("year") || "ALL";
      const typeFilter = searchParams.get("type") || "ALL";
      const majorFilter = searchParams.get("major") || "ALL";
      const specsOnly = searchParams.get("specs") === "1";
      const reviewOnly = searchParams.get("review") === "1";
      const scholarshipOnly = searchParams.get("scholarship") === "1";
      const qRaw = (searchParams.get("q") || "").trim();
      const q = qRaw.toLowerCase();
      const sortBy = searchParams.get("sort") || "rich";
      const submittedId = searchParams.get("submitted") || null;
      const isExport = searchParams.get("export") === "1";
      const includeMeta = searchParams.get("meta") === "1";
      const includeMap = searchParams.get("includeMap") === "1";
      const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);
      const maxLimit = isExport ? 5000 : 500;
      const defaultLimit = isExport ? 5000 : 60;
      const limit = Math.min(
        maxLimit,
        Math.max(1, parseInt(searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit)
      );

      // Start from the smallest inverted-index pool for O(k) filtering!
      let candidatePool: LiveWireRecord[] = records;
      let preFilteredSchool: string | null = null;
      let preFilteredRegion = false;

      if (selectedSchools.length > 0) {
        let bestSlug = selectedSchools[0];
        let bestArr = bySchoolSlug.get(bestSlug) || [];
        for (let i = 1; i < selectedSchools.length; i++) {
          const arr = bySchoolSlug.get(selectedSchools[i]) || [];
          if (arr.length < bestArr.length) {
            bestArr = arr;
            bestSlug = selectedSchools[i];
          }
        }
        candidatePool = bestArr;
        preFilteredSchool = bestSlug;
      } else if (regionFilter !== "ALL") {
        candidatePool = byRegion.get(regionFilter) || [];
        preFilteredRegion = true;
      }

      const matchedAliasSlugs = q
        ? Object.entries(SCHOOL_ALIASES)
            .filter(([, aliases]) => aliases.some((a) => a.toLowerCase() === q))
            .map(([slug]) => slug)
        : [];
      const isPureMedQuery = /^(?:의예|의예과|의대|의학과)$/.test(q);
      const majorFilterLower = majorFilter !== "ALL" ? majorFilter.toLowerCase() : "";

      const baseFiltered = candidatePool.filter((r) => {
        for (const slug of selectedSchools) {
          if (slug === preFilteredSchool) continue;
          if (getSchoolRoleInRecord(r, slug) === null) return false;
        }

        if (trackFilter !== "ALL" && !matchesSpecialTrack(r, trackFilter)) {
          return false;
        }

        if (programTrack !== "all" && r.programTrack !== programTrack) {
          return false;
        }

        if (testFilter !== "ALL" && r.testCategory !== testFilter) {
          return false;
        }

        if (regionFilter !== "ALL" && !preFilteredRegion) {
          const matchesReg = (code: string | undefined) => {
            if (!code) return false;
            if (regionFilter === "EU") return code === "EU" || code === "UK";
            return code === regionFilter;
          };
          const inRegion =
            matchesReg(r.registeredRegion) ||
            Boolean(r.regions && r.regions.some((reg) => matchesReg(reg)));
          if (!inRegion) return false;
        }

        if (offerFilter === "2+" && r.offerCount < 2) return false;
        if (offerFilter === "3+" && r.offerCount < 3) return false;
        if (offerFilter === "4+" && r.offerCount < 4) return false;
        if (offerFilter === "1" && r.offerCount !== 1) return false;

        if (outcomeFilter === "ENROLLED" && r.status !== "등록") return false;
        if (outcomeFilter === "ADMITTED" && r.status !== "등록" && r.status !== "합격") return false;
        if (outcomeFilter === "HAS_WAITLIST" && r.status !== "대기" && (r.waitlistedSchools || []).length === 0) return false;
        if (outcomeFilter === "HAS_REJECTED" && r.status !== "불합격" && (r.rejectedSchools || []).length === 0) return false;
        if (outcomeFilter === "REJECTED_ONLY" && r.status !== "불합격") return false;

        if (yearFilter === "2022-") {
          if (r.year > 2022) return false;
        } else if (yearFilter !== "ALL" && String(r.year) !== yearFilter) {
          return false;
        }

        if (typeFilter !== "ALL" && r.admissionType !== typeFilter) return false;
        if (majorFilter !== "ALL") {
          const cat = r.majorCategory || "";
          const mLow = (r.major || "").toLowerCase();
          if (cat !== majorFilter && !mLow.includes(majorFilterLower)) return false;
        }
        if (specsOnly && !r.gpa && !r.testScore && !r.scholarship) return false;
        if (reviewOnly && !r.review) return false;
        if (scholarshipOnly && !r.scholarship) return false;

        if (q) {
          if (matchedAliasSlugs.some((slug) => getSchoolRoleInRecord(r, slug) !== null)) {
            return true;
          }
          const hay = getRecordSearchText(r);
          if (isPureMedQuery) {
            if (!/(?<![한치수])(?:의예|의대|의학과|의과대)/.test(hay)) return false;
          } else if (!hay.includes(q)) {
            return false;
          }
        }

        return true;
      });

      const isSingleMode = selectedSchools.length === 1;
      const isPairMode = selectedSchools.length === 2;
      const primarySchoolSlug = selectedSchools[0] || null;
      const secondSchoolSlug = selectedSchools[1] || null;

      let singleSchoolStats: {
        total: number;
        enrolled: number;
        admittedTotal: number;
        waitlisted: number;
        rejected: number;
        topCompanions: Array<{ slug: string; count: number; facet: LiveWireSchoolFacet }>;
      } | null = null;

      if (isSingleMode && primarySchoolSlug) {
        let enrolled = 0;
        let admittedTotal = 0;
        let waitlisted = 0;
        let rejected = 0;
        const companionCounts = new Map<string, number>();

        for (const r of baseFiltered) {
          const role = getSchoolRoleInRecord(r, primarySchoolSlug);
          if (role === "ENROLLED") {
            enrolled++;
            admittedTotal++;
          } else if (role === "ADMITTED") {
            admittedTotal++;
          } else if (role === "WAITLISTED") {
            waitlisted++;
          } else if (role === "REJECTED") {
            rejected++;
          }

          if (role === "ENROLLED" || role === "ADMITTED") {
            const rs = r.registeredSlug?.toLowerCase();
            if (rs && rs !== primarySchoolSlug && (r.status === "등록" || r.status === "합격")) {
              companionCounts.set(rs, (companionCounts.get(rs) || 0) + 1);
            }
            for (const a of r.alsoAdmitted) {
              const as = a.slug?.toLowerCase();
              if (as && as !== primarySchoolSlug) {
                companionCounts.set(as, (companionCounts.get(as) || 0) + 1);
              }
            }
          }
        }

        const topCompanions = Array.from(companionCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([slug, count]) => {
            const facet = facetBySlug.get(slug);
            return facet ? { slug: facet.slug, count, facet } : null;
          })
          .filter((x): x is { slug: string; count: number; facet: LiveWireSchoolFacet } => Boolean(x));

        singleSchoolStats = {
          total: baseFiltered.length,
          enrolled,
          admittedTotal,
          waitlisted,
          rejected,
          topCompanions,
        };
      }

      let pairChoiceSummary: {
        total: number;
        choseA: number;
        choseB: number;
        choseOther: number;
        pctA: number;
        pctB: number;
      } | null = null;

      if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
        let choseA = 0;
        let choseB = 0;
        let choseOther = 0;
        for (const r of baseFiltered) {
          const rs = r.registeredSlug?.toLowerCase();
          if (rs === primarySchoolSlug) choseA++;
          else if (rs === secondSchoolSlug) choseB++;
          else choseOther++;
        }
        const direct = choseA + choseB;
        const pctA = direct > 0 ? Math.round((choseA / direct) * 100) : 50;
        pairChoiceSummary = {
          total: baseFiltered.length,
          choseA,
          choseB,
          choseOther,
          pctA,
          pctB: 100 - pctA,
        };
      }

      const finalFiltered =
        (isSingleMode && singleRoleFilter !== "ALL") || (isPairMode && pairChoiceSide !== "ALL")
          ? baseFiltered.filter((r) => {
              if (isSingleMode && primarySchoolSlug && singleRoleFilter !== "ALL") {
                const role = getSchoolRoleInRecord(r, primarySchoolSlug);
                if (singleRoleFilter === "ENROLLED" && role !== "ENROLLED") return false;
                if (singleRoleFilter === "ADMITTED" && role !== "ENROLLED" && role !== "ADMITTED") return false;
                if (singleRoleFilter === "WAITLISTED" && role !== "WAITLISTED") return false;
                if (singleRoleFilter === "REJECTED" && role !== "REJECTED") return false;
              }
              if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
                const rs = r.registeredSlug?.toLowerCase();
                if (pairChoiceSide === "A" && !(rs === primarySchoolSlug && r.status === "등록")) return false;
                if (pairChoiceSide === "B" && !(rs === secondSchoolSlug && r.status === "등록")) return false;
              }
              return true;
            })
          : baseFiltered;

      let sorted = finalFiltered;
      if (sortBy === "latest") {
        sorted = [...finalFiltered].sort((a, b) => {
          if (submittedId) {
            if (a.id === submittedId) return -1;
            if (b.id === submittedId) return 1;
          }
          const uA = a.isUserSubmitted || a.id.startsWith("user-ca-") ? 1 : 0;
          const uB = b.isUserSubmitted || b.id.startsWith("user-ca-") ? 1 : 0;
          if (uB !== uA) return uB - uA;
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          if (tB !== tA) return tB - tA;
          return b.year - a.year;
        });
      } else if (sortBy === "year_desc" || sortBy === "year") {
        sorted = [...finalFiltered].sort((a, b) => b.year - a.year || b.offerCount - a.offerCount);
      } else if (sortBy === "year_asc") {
        sorted = [...finalFiltered].sort((a, b) => a.year - b.year || b.offerCount - a.offerCount);
      } else if (sortBy === "offers_desc" || sortBy === "offers") {
        sorted = [...finalFiltered].sort((a, b) => b.offerCount - a.offerCount || b.year - a.year);
      } else if (sortBy === "univ_asc") {
        sorted = [...finalFiltered].sort((a, b) => a.registeredUniversity.localeCompare(b.registeredUniversity, "ko"));
      } else if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
        sorted = [...finalFiltered].sort((a, b) => {
          const rsA = a.registeredSlug?.toLowerCase();
          const rsB = b.registeredSlug?.toLowerCase();
          const dA = rsA === primarySchoolSlug || rsA === secondSchoolSlug ? 1 : 0;
          const dB = rsB === primarySchoolSlug || rsB === secondSchoolSlug ? 1 : 0;
          if (dB !== dA) return dB - dA;
          const rA = (a.gpa || a.testScore ? 2 : 0) + (a.review ? 2 : 0) + (a.admissionType !== "-" ? 1 : 0);
          const rB = (b.gpa || b.testScore ? 2 : 0) + (b.review ? 2 : 0) + (b.admissionType !== "-" ? 1 : 0);
          if (rB !== rA) return rB - rA;
          return b.year - a.year;
        });
      }

      const pageRecords = sorted.slice(offset, offset + limit);
      const totalFiltered = sorted.length;

      let mapCounts: Array<{ slug: string; enrolled: number; also: number }> | undefined;
      if (includeMap) {
        const mc = new Map<string, { enrolled: number; also: number }>();
        for (const r of sorted) {
          if (r.registeredSlug) {
            const k = r.registeredSlug.toLowerCase();
            if (facetBySlug.has(k)) {
              const cur = mc.get(k) || { enrolled: 0, also: 0 };
              cur.enrolled++;
              mc.set(k, cur);
            }
          }
          for (const a of r.alsoAdmitted) {
            if (a.slug) {
              const k = a.slug.toLowerCase();
              if (facetBySlug.has(k)) {
                const cur = mc.get(k) || { enrolled: 0, also: 0 };
                cur.also++;
                mc.set(k, cur);
              }
            }
          }
        }
        mapCounts = Array.from(mc.entries()).map(([slug, v]) => ({
          slug: facetBySlug.get(slug)?.slug || slug,
          enrolled: v.enrolled,
          also: v.also,
        }));
      }

      const body: Record<string, unknown> = {
        success: true,
        totalFiltered,
        offset,
        limit,
        hasMore: offset + pageRecords.length < totalFiltered,
        singleSchoolStats,
        pairChoiceSummary,
        records: pageRecords,
      };

      if (mapCounts) {
        body.mapCounts = mapCounts;
      }

      if (includeMeta) {
        body.summary = summary;
        body.regionCounts = regionCounts;
        body.schoolFacets = schoolFacets;
        body.admissionTypeFacets = admissionTypeFacets;
        body.majorFacets = majorFacets;
        body.availableYears = availableYears;
        body.specialTrackCounts = specialTrackCounts;
      }

      return NextResponse.json(body, { headers: respHeaders });
    }

    const schoolParam = (searchParams.get("school") || "").trim().toLowerCase();
    if (schoolParam) {
      const matched = bySchoolSlug.get(schoolParam) || [];
      let enrolled = 0;
      let coAdmitOther = 0;
      const companionMap = new Map<string, number>();
      const typeMap = new Map<string, number>();
      const yearSet = new Set<number>();

      for (const r of matched) {
        if (r.year) yearSet.add(r.year);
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
          const f = facetBySlug.get(slugKey);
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

      // Optional server-side filtering & pagination for fast SchoolRawDbPanel loading
      const roleFilter = (searchParams.get("role") || "ALL").toUpperCase();
      const companionSlug = (searchParams.get("companion") || "").trim().toLowerCase();
      const yearFilter = searchParams.get("year") || "ALL";
      const typeFilter = searchParams.get("type") || "ALL";
      const specsOnly = searchParams.get("specs") === "1";
      const q = (searchParams.get("q") || "").trim().toLowerCase();
      const returnAll = searchParams.get("all") === "1";
      const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);
      const limitParam = searchParams.get("limit");
      const limit = returnAll
        ? matched.length
        : Math.min(300, Math.max(1, parseInt(limitParam || "40", 10) || 40));

      const filteredSchool = matched.filter((r) => {
        const isEnrolledHere = r.registeredSlug?.toLowerCase() === schoolParam;
        if (roleFilter === "ENROLLED" && !isEnrolledHere) return false;
        if (roleFilter === "CO_ADMIT" && isEnrolledHere) return false;
        if (companionSlug) {
          const hasComp =
            r.registeredSlug?.toLowerCase() === companionSlug ||
            r.alsoAdmitted.some((a) => a.slug?.toLowerCase() === companionSlug);
          if (!hasComp) return false;
        }
        if (yearFilter !== "ALL" && String(r.year) !== yearFilter) return false;
        if (typeFilter !== "ALL" && r.admissionType !== typeFilter) return false;
        if (specsOnly && !r.gpa && !r.testScore && !r.scholarship) return false;
        if (q && !getRecordSearchText(r).includes(q)) return false;
        return true;
      });

      const pageRecords = filteredSchool.slice(offset, offset + limit);

      return NextResponse.json(
        {
          success: true,
          school: schoolParam,
          totalFiltered: filteredSchool.length,
          offset,
          limit,
          hasMore: offset + pageRecords.length < filteredSchool.length,
          availableYears: Array.from(yearSet).sort((a, b) => b - a),
          schoolStats: {
            total: matched.length,
            enrolled,
            coAdmitOther,
            topCompanions,
          },
          admissionTypeFacets: schoolAdmissionTypes,
          records: pageRecords,
        },
        { headers: CDN_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        summary,
        regionCounts,
        schoolFacets,
        admissionTypeFacets,
        majorFacets,
        topPairs,
        records,
      },
      { headers: respHeaders }
    );
  } catch (err) {
    console.error("[GET /api/livewire]", err);
    return NextResponse.json({ success: false, error: "Failed to load LiveWire feed" }, { status: 500 });
  }
}
