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
import { buildHomeSsrSnapshot } from "@/lib/homeSnapshot";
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
  majorFacets: Array<{ label: string; count: number }>;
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
    u: UniversityProfile,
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

  for (const r of records) {
    if (r.admissionType && r.admissionType !== "-") {
      admissionTypeMap.set(r.admissionType, (admissionTypeMap.get(r.admissionType) || 0) + 1);
    }
    if (r.majorCategory && r.majorCategory !== "기타/전공 미상") {
      majorCategoryMap.set(r.majorCategory, (majorCategoryMap.get(r.majorCategory) || 0) + 1);
    }
    for (const reg of r.regions) {
      regionCounts[reg] = (regionCounts[reg] || 0) + 1;
    }
    const touchedInRow = new Set<string>();
    if (r.registeredSlug) {
      const u = bySlug.get(r.registeredSlug);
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
      }
    }
    for (const a of r.alsoAdmitted) {
      if (a.slug && !touchedInRow.has(a.slug)) {
        const u = bySlug.get(a.slug);
        if (u) {
          touchFacet(u, "admitted");
          touchedInRow.add(u.slug);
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
        const u = bySlug.get(w.slug);
        if (u) {
          touchFacet(u, "waitlisted");
          touchedInRow.add(u.slug);
        }
      }
    }
    for (const j of r.rejectedSchools) {
      if (j.slug && !touchedInRow.has(j.slug)) {
        const u = bySlug.get(j.slug);
        if (u) {
          touchFacet(u, "rejected");
          touchedInRow.add(u.slug);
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
  const majorFacets = Array.from(majorCategoryMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  return { records, schoolFacets, regionCounts, admissionTypeFacets, majorFacets, topPairs };
}

let cachedPayload: {
  at: number;
  data: ReturnType<typeof buildUnifiedRecords>;
} | null = null;

const CDN_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

const REGIONAL_KR_SLUGS = new Set([
  "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu", "gnu", "kangwon", "jejunu",
  "pknu", "yu", "kmu", "donga", "chosun", "wku", "ulsan-med", "hallym", "sch",
  "inje", "handong", "koreatech", "changwon-u", "snue", "ginue", "knue",
]);

function selectFeaturedRecords(records: LiveWireRecord[]): LiveWireRecord[] {
  const rich = records.filter((r) => (r.review?.length || 0) >= 65);
  const snuMed = rich.filter((r) => {
    const hasSnu = r.registeredSlug === "snu" || r.alsoAdmitted.some((a) => a.slug === "snu");
    if (!hasSnu) return false;
    const hay = `${r.major} ${r.review || ""}`.replace(/한의예과?|한의학과?|한의대|치의예과?|치의학과?|수의예과?|수의학과?/g, " ");
    return /(?<![한치수])(?:의예|의대|의학과)/.test(hay);
  }).slice(0, 16);

  const twists = rich.filter((r) => {
    const hasRej = (r.rejectedSchools?.length || 0) >= 2 || r.status === "불합격";
    const high = /3\.9|4\.0|내신\s*1\.[0-4]/.test(r.gpa || "") || /15[2-9]\d|1600|\b3[456]\b|9[89]\./.test(r.testScore || "");
    return hasRej && high;
  }).slice(0, 16);

  const multi4 = rich.filter((r) => r.offerCount >= 4).slice(0, 14);
  const scholar = rich.filter((r) => Boolean(r.scholarship)).slice(0, 14);
  const regional = rich.filter((r) => r.registeredRegion === "KR" && Boolean(r.registeredSlug && REGIONAL_KR_SLUGS.has(r.registeredSlug))).slice(0, 14);
  const multiRecent = records.filter((r) => r.offerCount >= 2).slice(0, 16);

  const seen = new Set<string>();
  const out: LiveWireRecord[] = [];
  for (const list of [snuMed, twists, multi4, scholar, regional, multiRecent]) {
    for (const r of list) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      // Trim review to 420 chars for ultra-light featured payload (~45KB total!)
      out.push({
        ...r,
        review: r.review && r.review.length > 420 ? `${r.review.slice(0, 417)}...` : r.review,
      });
    }
  }
  return out;
}

async function getUnifiedRecordsCached(forceFresh = false) {
  const now = Date.now();
  if (!forceFresh && cachedPayload && now - cachedPayload.at < 60_000) {
    return cachedPayload.data;
  }
  const [liveCa, liveAdm] = await Promise.all([
    fetchLiveCrossAdmitsFromSupabase(forceFresh),
    fetchLiveAdmissionsFromSupabase(forceFresh),
  ]);
  const data = buildUnifiedRecords(liveCa, liveAdm);
  cachedPayload = { at: now, data };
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

    // Ultra-fast path (<15ms cold, <1ms warm): ticker & featured bypass building all 9,000+ unified rows!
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

    const { records, schoolFacets, regionCounts, admissionTypeFacets, majorFacets, topPairs } =
      await getUnifiedRecordsCached(forceFresh);

    const schoolParam = (searchParams.get("school") || "").trim().toLowerCase();
    if (schoolParam) {
      const matched = records.filter(
        (r) =>
          r.registeredSlug?.toLowerCase() === schoolParam ||
          r.alsoAdmitted.some((a) => a.slug?.toLowerCase() === schoolParam) ||
          r.waitlistedSchools.some((w) => w.slug?.toLowerCase() === schoolParam) ||
          r.rejectedSchools.some((j) => j.slug?.toLowerCase() === schoolParam)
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

      return NextResponse.json(
        {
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
        },
        { headers: CDN_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        summary: {
          total: records.length,
          multi2Plus: records.filter((r) => r.offerCount >= 2).length,
          multi3Plus: records.filter((r) => r.offerCount >= 3).length,
          multi4Plus: records.filter((r) => r.offerCount >= 4).length,
          withSpecs: records.filter((r) => Boolean(r.gpa || r.testScore)).length,
          withReview: records.filter((r) => Boolean(r.review)).length,
          withScholarship: records.filter((r) => Boolean(r.scholarship)).length,
          withRejected: records.filter((r) => r.status === "불합격" || r.rejectedSchools.length > 0).length,
          withWaitlisted: records.filter((r) => r.status === "대기" || r.waitlistedSchools.length > 0).length,
        },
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
