import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  getUniversitiesLite,
  type UniversityLite,
} from "../lib/dataStore";
import {
  SPECIAL_TRACKS,
  matchesSpecialTrack,
  type SpecialTrackKey,
} from "../lib/specialTracks";
import { getReviewQualityBoost } from "../lib/reviewQuality";
import type { WorldRegion } from "../lib/types";
import type {
  LiveWireRecord,
  LiveWireSchoolBadge,
  LiveWireSchoolFacet,
  ProgramTrack,
  TestCategory,
} from "../app/api/livewire/route";

/**
 * Compact serialized badge — stores only slug (when known) + major + fallback name,
 * hydrated back to full LiveWireSchoolBadge from universities-lite.json ONLY for the
 * 24-60 records returned on each API page!
 */
export interface CompactBadge {
  s?: string; // university slug
  n?: string; // fallback name only if slug is missing
  m?: string; // admitted major
}

export interface CompactLiveWireRecord {
  id: string;
  dh: string; // detailHref
  rs?: string; // registeredSlug
  ru?: string; // fallback registeredUniversity only if rs missing
  rr: WorldRegion; // registeredRegion
  mj: string; // major
  mc?: string; // majorCategory
  aa: CompactBadge[]; // alsoAdmitted
  wl?: CompactBadge[]; // waitlistedSchools
  apl?: CompactBadge[]; // appliedSchools (applied-only / unconfirmed)
  rj?: CompactBadge[]; // rejectedSchools
  rg: WorldRegion[]; // regions
  oc: number; // offerCount
  yr: number; // year
  pt: ProgramTrack; // programTrack
  at: string; // admissionType
  st: "등록" | "합격" | "대기" | "지원" | "불합격"; // status
  gp?: string; // gpa
  ts?: string; // testScore
  tc?: TestCategory; // testCategory
  ap?: string; // apIb
  sc?: string; // scholarship
  ex?: string[]; // extracurriculars
  rv?: string; // review
  rt?: string[]; // reasonTags
  vf?: 1; // verified
  us?: 1; // isUserSubmitted
  sl: string; // sourceLabel
  ca: string; // createdAt
  tk?: number; // bitmask of SPECIAL_TRACKS indices!
}

export interface PrebuiltLiveWireBundle {
  version: number;
  builtAt: string;
  records: CompactLiveWireRecord[];
  schoolFacets: LiveWireSchoolFacet[];
  regionCounts: Record<string, number>;
  admissionTypeFacets: Array<{ label: string; count: number }>;
  majorFacets: Array<{ label: string; count: number }>;
  topPairs: Array<{
    pairSlug: string;
    leftShort: string;
    rightShort: string;
    leftName: string;
    rightName: string;
    count: number;
  }>;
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
    withApplied: number;
  };
  availableYears: number[];
  specialTrackCounts: Record<SpecialTrackKey, number>;
}

function classifyMajorCategory(major?: string): string {
  const m = (major || "").trim();
  if (!m || /전공\s*미상|undecided|unknown|general|미정/i.test(m)) return "기타/전공 미상";
  if (/한의예|한의학|한의대/i.test(m)) return "한의예·한의학";
  if (/치의예|치의학|치대|歯学/i.test(m)) return "치의예·치의학";
  if (/수의예|수의학|수의대|veterinary|獣医/i.test(m)) return "수의예·수의학";
  if (/약학|약대|pharmacy|pharmd|薬学/i.test(m)) return "약학·약대";
  if (/(?<![한치수])(?:의예|의대|의학과|의과대)|pre-?med|medicine|\bmd\b|医学/i.test(m)) return "의예·의학";
  if (/간호|nursing|보건|public health|health|看護|保健/i.test(m)) return "간호·보건";
  if (/컴퓨터|컴공|전산|소프트웨어|인공지능|데이터|정보통신|사이버|computer|software|\bcs\b|eecs|data\s*science|\bai\b|informatics|情報/i.test(m)) return "컴퓨터·SW·AI";
  if (/전기|전자|반도체|통신|로봇|electrical|electronic|\bece\b|semiconductor/i.test(m)) return "전기·전자·반도체";
  if (/기계|항공|우주|조선|해양|산업공|메카트로닉스|mechanical|aerospace|industrial|naval|ocean/i.test(m)) return "기계·항공·산업";
  if (/화학공|화생공|신소재|재료|건축|토목|건설|환경|에너지|원자핵|chemical|materials|civil|architecture|engineering|工学|理工|建築/i.test(m)) return "화공·신소재·건축";
  if (/생명|생물|바이오|뇌과학|biology|biochem|neuroscience|biomedical|bioeng|生命|農学/i.test(m)) return "생명·바이오";
  if (/수학|수리|통계|물리|화학|math|stat|physics|chemistry|actuarial|理学/i.test(m)) return "수학·통계·자연과학";
  if (/경영|경제|금융|회계|무역|물류|business|econ|finance|mba|accounting|management|marketing|commerce|経済|経営|商学/i.test(m)) return "경영·경제·금융";
  if (/법학|로스쿨|law|\bjd\b|legal|法学/i.test(m)) return "법학·로스쿨";
  if (/교육|사범|초등|education|教育/i.test(m)) return "교육·사범·교대";
  if (/심리|정치|외교|행정|사회|철학|사학|국문|영문|언어|국제|미디어|언론|자유전공|psych|poli|international|policy|history|philosophy|english|comm|journalism|sociology|文学|人文|社会|心理|国際|外国語|政策/i.test(m)) return "인문·사회·정치·심리";
  if (/디자인|미술|음악|영상|연극|예술|art|design|music|film|theater|芸術|美術|デザイン/i.test(m)) return "예술·디자인·미디어";
  return "기타/전공 미상";
}

function classifyTrack(
  admissionType: string,
  major: string,
  region: string,
  subreddit?: string
): ProgramTrack {
  const combined = `${admissionType} ${major} ${subreddit || ""}`.toLowerCase();
  const isUndergradCycle =
    /수시|정시|학생부|논술|내신|수능|학부|\bsat\b|\bact\b|jee|ucas|abitur|共通テスト/i.test(
      admissionType
    );
  if (!isUndergradCycle && (/\bmba\b|경영전문대학원|round\s*[12]/i.test(combined))) return "mba";
  if (
    !isUndergradCycle &&
    /(?:로스쿨|법학전문|법전원|law\s*school|\bjd\b|\bj\.d\.|\bllm\b|\blsat\b|\bleet\b|lawschooladmissions)/i.test(
      combined
    )
  ) {
    return "law";
  }
  if (combined.includes("transfer") || combined.includes("편입") || combined.includes("編入")) return "transfer";
  if (
    !isUndergradCycle &&
    /(?:\bphd\b|\bph\.d\.|석사|박사|대학원|大学院|修士|博士|\bmasters?\b|\bgraduate\b|\bmfa\b|\bedd\b|\bms\/|gradadmissions)/i.test(combined)
  ) {
    return "grad";
  }
  if (region === "KR" || combined.includes("수시") || combined.includes("정시") || combined.includes("내신")) return "kr";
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

function cleanStatStr(raw?: string): string | undefined {
  if (!raw) return undefined;
  let s = raw.trim().replace(/\s+/g, " ");
  if (!s) return undefined;
  // Collapse duplicated prefixes like "GMAT GMAT 755", "SAT SAT 1550", "GPA GPA 3.9", "내신 내신 1.13"
  s = s.replace(/\b(GMAT|SAT|ACT|GRE|LSAT|MCAT|IELTS|TOEFL|IB|AP|GPA|CGPA)\s+\1\b/gi, "$1");
  s = s.replace(/(내신|수능|백분위)\s+\1/g, "$1");
  return s;
}

function recordRichness(r: CompactLiveWireRecord): number {
  let score = 0;
  if (r.us) score += 100;
  if (r.vf) score += 20;
  score += r.aa.length * 4;
  score += r.aa.filter((b) => Boolean(b.m)).length * 3;
  score += (r.wl?.length || 0) * 2;
  score += (r.rj?.length || 0) * 2;
  if (r.gp) score += 3;
  if (r.ts) score += 3;
  if (r.ap) score += 2;
  if (r.sc) score += 3;
  if (r.ex?.length) score += 2;
  if (r.rv) score += Math.min(10, Math.floor(r.rv.length / 40));
  if (r.st === "등록") score += 2;
  return score;
}

function main() {
  const t0 = Date.now();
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

  const crossSubs = getCrossAdmitSubmissions();
  const admRecords = getAdmissionRecords();
  const admById = new Map(admRecords.map((a) => [a.id, a]));
  const consumedAdmIds = new Set<string>();
  const nowMs = Date.now();

  const sanitizeCreatedAt = (raw: string | Date | undefined, isUser: boolean): string => {
    const str = typeof raw === "string" ? raw : raw instanceof Date ? raw.toISOString() : "2025-03-01T00:00:00.000Z";
    if (isUser) return str;
    const ms = new Date(str).getTime();
    if (!Number.isFinite(ms) || ms > nowMs) return "2026-03-15T09:00:00.000Z";
    return str;
  };

  const toCompactBadges = (
    names: string[] | undefined,
    slugs: string[] | undefined,
    excludeKeys: Set<string>,
    regionSet: Set<WorldRegion>,
    admittedMajors?: Record<string, string>
  ): CompactBadge[] => {
    const out: CompactBadge[] = [];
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
      const b: CompactBadge = {};
      if (u?.slug) b.s = u.slug;
      else b.n = nm;
      if (badgeMajor) b.m = badgeMajor;
      out.push(b);
    }
    return out;
  };

  const rows: CompactLiveWireRecord[] = [];

  for (const s of crossSubs) {
    const regUni =
      findUni(s.registeredSlug, bySlug, byName) ||
      findUni(s.registeredUniversity, bySlug, byName);

    let linkedAdmId: string | undefined;
    const lastDash = s.id.lastIndexOf("-");
    const withTrailingAdm =
      lastDash > 0 ? `${s.id.slice(0, lastDash)}-adm-${s.id.slice(lastDash + 1)}` : "";
    if (s.id.startsWith("bridge-")) {
      const baseId = s.id.slice(7);
      if (admById.has(baseId)) {
        linkedAdmId = baseId;
        consumedAdmIds.add(baseId);
      }
    } else if (withTrailingAdm && admById.has(withTrailingAdm)) {
      linkedAdmId = withTrailingAdm;
      consumedAdmIds.add(withTrailingAdm);
    } else if (s.id.includes("-ca-")) {
      const c = s.id.replace("-ca-", "-adm-");
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("ca-")) {
      const c1 = `adm-${s.id}`;
      const c2 = `adm-${s.id.slice(3)}`;
      if (admById.has(c1)) { linkedAdmId = c1; consumedAdmIds.add(c1); }
      else if (admById.has(c2)) { linkedAdmId = c2; consumedAdmIds.add(c2); }
    } else if (s.id.startsWith("legacy-ca-")) {
      const c = `legacy-adm-${s.id.slice(10)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("kr-snumed-")) {
      const c = `kr-snumed-adm-${s.id.slice(10)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("kr-snuyon-")) {
      const c = `kr-snuyon-adm-${s.id.slice(10)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("kr-snuku-")) {
      const c = `kr-snuku-adm-${s.id.slice(9)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("kr-reg-")) {
      const c = `kr-reg-adm-${s.id.slice(7)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("kr-dc-")) {
      const c = `kr-dc-adm-${s.id.slice(6)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else if (s.id.startsWith("pub-kr-")) {
      const c = `pub-kr-adm-${s.id.slice(7)}`;
      if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
    } else {
      const m = s.id.match(/^([a-z0-9]+)-(.+)$/i);
      if (m) {
        const c = `${m[1]}-adm-${m[2]}`;
        if (admById.has(c)) { linkedAdmId = c; consumedAdmIds.add(c); }
      }
    }

    const linkedAdm = linkedAdmId ? admById.get(linkedAdmId) : undefined;
    const regKey = (regUni?.slug || s.registeredUniversity).toLowerCase();
    const regionSet = new Set<WorldRegion>();
    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(s.registeredUniversity) ? "KR" : "US");
    regionSet.add(regRegion);

    const alsoList = toCompactBadges(
      s.admittedUniversities?.length ? s.admittedUniversities : linkedAdm?.alsoAdmitted,
      s.admittedUniversities?.length ? s.admittedSlugs : undefined,
      new Set([regKey]),
      regionSet,
      s.admittedMajors
    );
    const admittedKeys = new Set<string>([regKey, ...alsoList.map((b) => (b.s || b.n || "").toLowerCase())]);
    const waitlistedList = toCompactBadges(
      s.waitlistedUniversities?.length ? s.waitlistedUniversities : linkedAdm?.waitlistedSchools,
      s.waitlistedUniversities?.length ? s.waitlistedSlugs : undefined,
      admittedKeys,
      regionSet
    );
    const appliedList = toCompactBadges(
      s.appliedUniversities?.length ? s.appliedUniversities : linkedAdm?.appliedSchools,
      s.appliedUniversities?.length ? s.appliedSlugs : undefined,
      new Set([...admittedKeys, ...waitlistedList.map((b) => (b.s || b.n || "").toLowerCase())]),
      regionSet
    );
    const rejectedList = toCompactBadges(
      s.rejectedUniversities?.length ? s.rejectedUniversities : linkedAdm?.rejectedSchools,
      s.rejectedUniversities?.length ? s.rejectedSlugs : undefined,
      new Set([
        ...admittedKeys,
        ...waitlistedList.map((b) => (b.s || b.n || "").toLowerCase()),
        ...appliedList.map((b) => (b.s || b.n || "").toLowerCase()),
      ]),
      regionSet
    );

    const admissionType = s.admissionType || linkedAdm?.admissionType || (regRegion === "KR" ? "수시/정시" : "RD / Regular");
    const major = s.registeredMajor || linkedAdm?.major || "전공 미상";
    const subReview = s.review || (s.quote && !s.quote.includes("공개 입시 아카이브") ? s.quote : undefined);
    const admReview = linkedAdm?.review && linkedAdm.review.trim().length >= 4 ? linkedAdm.review.trim() : undefined;
    const review =
      subReview && admReview
        ? admReview.length > subReview.length + 20
          ? admReview
          : subReview
        : subReview || admReview;

    const linkedScholarship = (linkedAdm?.specialSkills || []).find((sk) =>
      /(?:grant|scholarship|full ride|full tuition|gks|\$\d)/i.test(sk)
    );
    const linkedEx = (linkedAdm?.specialSkills || []).filter((sk) => sk !== linkedScholarship).slice(0, 4);
    const gpaClean = cleanStatStr(s.specs?.gpa || linkedAdm?.gpa?.unweighted);
    const testClean = cleanStatStr(s.specs?.testScore || linkedAdm?.testScores?.score);
    const apClean = cleanStatStr(
      s.specs?.apIb || (linkedAdm?.gpa?.ap && linkedAdm.gpa.ap.length > 0 ? linkedAdm.gpa.ap.join(", ") : undefined)
    );
    const scholarshipClean = s.specs?.scholarship || (linkedScholarship ? linkedScholarship.replace(/^🏆\s*/, "") : undefined);
    const exClean = s.specs?.extracurriculars?.length ? s.specs.extracurriculars : linkedEx;
    const tcClean = classifyTestCategory(testClean, apClean);

    const rec: CompactLiveWireRecord = {
      id: s.id,
      dh: `/admissions/${encodeURIComponent(linkedAdmId || s.id)}`,
      rs: regUni?.slug || s.registeredSlug,
      ...(regUni ? {} : { ru: s.registeredUniversity }),
      rr: regRegion,
      mj: major,
      mc: classifyMajorCategory(major),
      aa: alsoList,
      ...(waitlistedList.length ? { wl: waitlistedList } : {}),
      ...(appliedList.length ? { apl: appliedList } : {}),
      ...(rejectedList.length ? { rj: rejectedList } : {}),
      rg: Array.from(regionSet),
      oc: 1 + alsoList.length,
      yr: s.year || linkedAdm?.year || 2025,
      pt: classifyTrack(admissionType, major, regRegion, s.subreddit),
      at: admissionType,
      st: "등록",
      ...(gpaClean ? { gp: gpaClean } : {}),
      ...(testClean ? { ts: testClean } : {}),
      ...(tcClean ? { tc: tcClean } : {}),
      ...(apClean ? { ap: apClean } : {}),
      ...(scholarshipClean ? { sc: scholarshipClean } : {}),
      ...(exClean?.length ? { ex: exClean } : {}),
      ...(review ? { rv: review } : {}),
      ...(s.reasonTags?.length ? { rt: s.reasonTags } : {}),
      ...(s.verified || linkedAdm?.source === "verified" ? { vf: 1 as const } : {}),
      ...(s.id.startsWith("user-ca-") ? { us: 1 as const } : {}),
      sl: s.subreddit || (s.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Direct DB"),
      ca: sanitizeCreatedAt(s.createdAt, s.id.startsWith("user-ca-")),
    };
    rows.push(rec);
    consumedAdmIds.add(s.id);
  }

  for (const a of admRecords) {
    if (consumedAdmIds.has(a.id)) continue;
    const regUni =
      findUni(a.universitySlug, bySlug, byName) ||
      findUni(a.university, bySlug, byName) ||
      findUni(a.universityEn, bySlug, byName);

    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(a.university) ? "KR" : "US");
    const regionSet = new Set<WorldRegion>([regRegion]);
    const primaryKey = (regUni?.slug || a.university).toLowerCase();
    const recStatus: "등록" | "합격" | "대기" | "지원" | "불합격" =
      a.status === "등록" || a.status === "대기" || a.status === "지원" || a.status === "불합격"
        ? a.status
        : "합격";
    const isPositivePrimary = recStatus === "등록" || recStatus === "합격";

    const alsoList = isPositivePrimary ? toCompactBadges(a.alsoAdmitted, undefined, new Set([primaryKey]), regionSet) : [];
    const admittedKeys = isPositivePrimary
      ? new Set<string>([primaryKey, ...alsoList.map((b) => (b.s || b.n || "").toLowerCase())])
      : new Set<string>();
    const waitlistedList = toCompactBadges(a.waitlistedSchools, undefined, admittedKeys, regionSet);
    const appliedList = toCompactBadges(
      a.appliedSchools,
      undefined,
      new Set([...admittedKeys, ...waitlistedList.map((b) => (b.s || b.n || "").toLowerCase())]),
      regionSet
    );
    const rejectedList = toCompactBadges(
      a.rejectedSchools,
      undefined,
      new Set([
        ...admittedKeys,
        ...waitlistedList.map((b) => (b.s || b.n || "").toLowerCase()),
        ...appliedList.map((b) => (b.s || b.n || "").toLowerCase()),
      ]),
      regionSet
    );

    const scholarshipSkill = (a.specialSkills || []).find((sk) =>
      /(?:grant|scholarship|full ride|full tuition|gks|\$\d)/i.test(sk)
    );
    const apIb = a.gpa?.ap && a.gpa.ap.length > 0 ? a.gpa.ap.join(", ") : undefined;
    const ex = (a.specialSkills || []).filter((sk) => sk !== scholarshipSkill).slice(0, 4);
    const review = a.review && a.review.trim().length >= 4 ? a.review.trim() : undefined;
    const isUser = a.id.startsWith("user-adm-") || a.source === "user";

    const gpaCleanAdm = cleanStatStr(a.gpa?.unweighted);
    const testCleanAdm = cleanStatStr(a.testScores?.score);
    const apCleanAdm = cleanStatStr(apIb);
    const tcCleanAdm = classifyTestCategory(testCleanAdm, apCleanAdm);

    rows.push({
      id: a.id,
      dh: `/admissions/${a.id}`,
      rs: regUni?.slug || a.universitySlug,
      ...(regUni ? {} : { ru: a.universityEn || a.university }),
      rr: regRegion,
      mj: a.major || "전공 미상",
      mc: classifyMajorCategory(a.major),
      aa: alsoList,
      ...(waitlistedList.length ? { wl: waitlistedList } : {}),
      ...(appliedList.length ? { apl: appliedList } : {}),
      ...(rejectedList.length ? { rj: rejectedList } : {}),
      rg: Array.from(regionSet),
      oc: isPositivePrimary ? 1 + alsoList.length : 0,
      yr: a.year || 2024,
      pt: classifyTrack(a.admissionType || "", a.major || "", regRegion),
      at: a.admissionType || "-",
      st: recStatus,
      ...(gpaCleanAdm ? { gp: gpaCleanAdm } : {}),
      ...(testCleanAdm ? { ts: testCleanAdm } : {}),
      ...(tcCleanAdm ? { tc: tcCleanAdm } : {}),
      ...(apCleanAdm ? { ap: apCleanAdm } : {}),
      ...(scholarshipSkill ? { sc: scholarshipSkill.replace(/^🏆\s*/, "") } : {}),
      ...(ex.length ? { ex } : {}),
      ...(review ? { rv: review } : {}),
      ...(a.source === "verified" ? { vf: 1 as const } : {}),
      ...(isUser ? { us: 1 as const } : {}),
      sl: a.id.startsWith("legacy-") ? "CrossAdmit Archive" : "Global Archive",
      ca: sanitizeCreatedAt(a.createdAt, isUser),
    });
  }

  // Deduplicate template seeds, exact-ID twins, AND cross-file/same-content duplicates (keep richer record)
  const deduped: CompactLiveWireRecord[] = [];
  const seenTemplateKeys = new Set<string>();
  const seenIdIdx = new Map<string, number>();
  const seenContentIdx = new Map<string, number>();
  let droppedContentDups = 0;

  for (const r of rows) {
    const existingIdIdx = seenIdIdx.get(r.id);
    if (existingIdIdx !== undefined) {
      droppedContentDups++;
      if (recordRichness(r) > recordRichness(deduped[existingIdIdx])) {
        deduped[existingIdIdx] = r;
      }
      continue;
    }

    const isSeed = !r.us && /^(?:ca|adm)-2027-/.test(r.id);
    if (isSeed) {
      const key = `${r.rs || r.ru || ""}|${r.mj}|${(r.rv || "").slice(0, 40)}`;
      if (seenTemplateKeys.has(key)) continue;
      seenTemplateKeys.add(key);
    }

    const normRev = (r.rv || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (normRev.length >= 25) {
      const primaryKey = (r.rs || r.ru || "").toLowerCase();
      // Long reviews (>= 65 chars) uniquely identify the same student post;
      // shorter phrases also require matching year + companion offers + stats so distinct records never collide.
      const contentKey =
        normRev.length >= 65
          ? `L|${primaryKey}|${normRev.slice(0, 120)}`
          : `S|${primaryKey}|${r.yr}|${r.aa.map((b) => b.s || b.n || "").sort().join(",")}|${r.gp || ""}|${r.ts || ""}|${normRev}`;
      const existingIdx = seenContentIdx.get(contentKey);
      if (existingIdx !== undefined) {
        droppedContentDups++;
        if (recordRichness(r) > recordRichness(deduped[existingIdx])) {
          deduped[existingIdx] = r;
        }
        continue;
      }
      seenContentIdx.set(contentKey, deduped.length);
    }
    seenIdIdx.set(r.id, deduped.length);
    deduped.push(r);
  }
  console.log(`Dedup summary: consumedAdmIds=${consumedAdmIds.size}, droppedContentDups=${droppedContentDups}, finalRows=${deduped.length}`);

  // Deterministic FNV-1a mix hash so default DB order blends years (2000–2027), schools & regions naturally
  // while keeping rich, real records at the top (explicit year_desc/year_asc/latest sorts remain in API).
  const mixHash = (str: string): number => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  // Pre-compute coarse quality bucket + deterministic mix hash (zero year-desc bias!)
  const sortMeta = new Map<string, { seed: number; tier: number; mix: number }>();
  for (const r of deduped) {
    const rawScore =
      getReviewQualityBoost(r.id, r.rv, r.sl) +
      (r.oc >= 3 ? 6 : r.oc === 2 ? 4 : 0) +
      (r.gp || r.ts ? 3 : 0) +
      (r.rv ? 3 : 0) +
      (r.sc ? 2 : 0);
    // Coarse quality tier (0..4) so high-quality records from 2005, 2014, 2019, 2025, 2026 share the same top tier and blend!
    const tier = Math.min(4, Math.floor(Math.max(0, rawScore) / 5));
    sortMeta.set(r.id, {
      seed: !r.us && /^(?:ca|adm)-2027-/.test(r.id) ? 1 : 0,
      tier,
      mix: mixHash(`${r.id}|${r.yr}|${r.rs || r.ru || ""}`),
    });
  }
  deduped.sort((a, b) => {
    const ma = sortMeta.get(a.id)!;
    const mb = sortMeta.get(b.id)!;
    if (ma.seed !== mb.seed) return ma.seed - mb.seed;
    if (mb.tier !== ma.tier) return mb.tier - ma.tier;
    return ma.mix - mb.mix;
  });

  // Interleave top-tier records across distinct years so page 1 immediately showcases 2003–2026 diversity
  const TOP_WINDOW = Math.min(deduped.length, 4000);
  const byYrBuckets = new Map<number, CompactLiveWireRecord[]>();
  for (let i = 0; i < TOP_WINDOW; i++) {
    const rec = deduped[i];
    const y = rec.yr || 2025;
    let b = byYrBuckets.get(y);
    if (!b) {
      b = [];
      byYrBuckets.set(y, b);
    }
    b.push(rec);
  }
  const yrKeys = Array.from(byYrBuckets.keys()).sort((a, b) => mixHash(`y-${a}`) - mixHash(`y-${b}`));
  const interleaved: CompactLiveWireRecord[] = [];
  let round = 0;
  while (interleaved.length < TOP_WINDOW) {
    let pushedAny = false;
    for (const y of yrKeys) {
      const b = byYrBuckets.get(y)!;
      if (round < b.length) {
        interleaved.push(b[round]);
        pushedAny = true;
      }
    }
    if (!pushedAny) break;
    round++;
  }
  for (let i = 0; i < interleaved.length; i++) {
    deduped[i] = interleaved[i];
  }

  // Facets + Summary + Track Bitmask
  const schoolCounts = new Map<string, LiveWireSchoolFacet>();
  const regionCounts: Record<string, number> = {
    ALL: deduped.length,
    KR: 0, US: 0, UK: 0, CA: 0, JP: 0, CN: 0, ASIA: 0, EU: 0, AU: 0,
  };
  const pairCounts = new Map<string, { pairSlug: string; leftShort: string; rightShort: string; leftName: string; rightName: string; count: number }>();
  const admissionTypeMap = new Map<string, number>();
  const majorCategoryMap = new Map<string, number>();
  const yearSet = new Set<number>();
  const specialTrackCounts: Record<SpecialTrackKey, number> = {
    law: 0, mba: 0, med: 0, dent: 0, pharm: 0, oriental: 0, vet: 0, grad: 0,
  };
  let multi2Plus = 0, multi3Plus = 0, multi4Plus = 0, withSpecs = 0, withReview = 0, withScholarship = 0, withRejected = 0, withWaitlisted = 0, withApplied = 0;

  const touchFacet = (u: UniversityLite, role: "enrolled" | "admitted" | "waitlisted" | "applied" | "rejected") => {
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
        appliedCount: 0,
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
    else if (role === "applied") cur.appliedCount = (cur.appliedCount || 0) + 1;
    else cur.rejectedCount++;
  };

  for (const r of deduped) {
    if (r.yr) yearSet.add(r.yr);
    if (r.oc >= 2) multi2Plus++;
    if (r.oc >= 3) multi3Plus++;
    if (r.oc >= 4) multi4Plus++;
    if (r.gp || r.ts) withSpecs++;
    if (r.rv) withReview++;
    if (r.sc) withScholarship++;
    if (r.st === "불합격" || (r.rj && r.rj.length > 0)) withRejected++;
    if (r.st === "대기" || (r.wl && r.wl.length > 0)) withWaitlisted++;
    if (r.st === "지원" || (r.apl && r.apl.length > 0)) withApplied++;

    let mask = 0;
    const matchInput = {
      major: r.mj,
      majorCategory: r.mc,
      programTrack: r.pt,
      admissionType: r.at,
      testScore: r.ts,
      review: r.rv,
      alsoAdmitted: r.aa.map((b) => ({ major: b.m, name: b.n || b.s })),
    };
    for (let i = 0; i < SPECIAL_TRACKS.length; i++) {
      const tr = SPECIAL_TRACKS[i];
      if (matchesSpecialTrack(matchInput, tr.key)) {
        specialTrackCounts[tr.key]++;
        mask |= 1 << i;
      }
    }
    if (mask > 0) r.tk = mask;

    if (r.at && r.at !== "-") admissionTypeMap.set(r.at, (admissionTypeMap.get(r.at) || 0) + 1);
    if (r.mc && r.mc !== "기타/전공 미상") majorCategoryMap.set(r.mc, (majorCategoryMap.get(r.mc) || 0) + 1);
    for (const reg of r.rg) regionCounts[reg] = (regionCounts[reg] || 0) + 1;

    const touched = new Set<string>();
    if (r.rs) {
      const u = bySlug.get(r.rs.toLowerCase());
      if (u) {
        const primaryRole =
          r.st === "등록"
            ? "enrolled"
            : r.st === "합격"
            ? "admitted"
            : r.st === "대기"
            ? "waitlisted"
            : r.st === "지원"
            ? "applied"
            : "rejected";
        touchFacet(u, primaryRole);
        touched.add(u.slug);
      }
    }
    for (const a of r.aa) {
      if (a.s && !touched.has(a.s)) {
        const u = bySlug.get(a.s.toLowerCase());
        if (u) { touchFacet(u, "admitted"); touched.add(u.slug); }
      }
      if (r.rs && a.s && r.rs !== a.s && (r.st === "등록" || r.st === "합격")) {
        const [s1, s2] = [r.rs, a.s].sort();
        const key = `${s1}-vs-${s2}`;
        const u1 = bySlug.get(s1);
        const u2 = bySlug.get(s2);
        if (u1 && u2) {
          const pc = pairCounts.get(key) || {
            pairSlug: key, leftShort: u1.shortName, rightShort: u2.shortName, leftName: u1.name.ko, rightName: u2.name.ko, count: 0,
          };
          pc.count++;
          pairCounts.set(key, pc);
        }
      }
    }
    for (const w of r.wl || []) {
      if (w.s && !touched.has(w.s)) {
        const u = bySlug.get(w.s.toLowerCase());
        if (u) { touchFacet(u, "waitlisted"); touched.add(u.slug); }
      }
    }
    for (const ap of r.apl || []) {
      if (ap.s && !touched.has(ap.s)) {
        const u = bySlug.get(ap.s.toLowerCase());
        if (u) { touchFacet(u, "applied"); touched.add(u.slug); }
      }
    }
    for (const j of r.rj || []) {
      if (j.s && !touched.has(j.s)) {
        const u = bySlug.get(j.s.toLowerCase());
        if (u) { touchFacet(u, "rejected"); touched.add(u.slug); }
      }
    }
  }

  const bundle: PrebuiltLiveWireBundle = {
    version: 1,
    builtAt: new Date().toISOString(),
    records: deduped,
    schoolFacets: Array.from(schoolCounts.values()).sort((a, b) => b.count - a.count),
    regionCounts,
    admissionTypeFacets: Array.from(admissionTypeMap.entries()).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 30),
    majorFacets: Array.from(majorCategoryMap.entries()).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    topPairs: Array.from(pairCounts.values()).sort((a, b) => b.count - a.count).slice(0, 12),
    summary: {
      total: deduped.length,
      multi2Plus,
      multi3Plus,
      multi4Plus,
      withSpecs,
      withReview,
      withScholarship,
      withRejected,
      withWaitlisted,
      withApplied,
    },
    availableYears: Array.from(yearSet).sort((a, b) => b - a),
    specialTrackCounts,
  };

  const metaPayload = {
    version: 1,
    builtAt: bundle.builtAt,
    schoolFacets: bundle.schoolFacets,
    regionCounts: bundle.regionCounts,
    admissionTypeFacets: bundle.admissionTypeFacets,
    majorFacets: bundle.majorFacets,
    topPairs: bundle.topPairs,
    summary: bundle.summary,
    availableYears: bundle.availableYears,
    specialTrackCounts: bundle.specialTrackCounts,
  };
  const metaJson = JSON.stringify(metaPayload);
  fs.writeFileSync(path.join(process.cwd(), "data", "livewire-meta.json"), metaJson, "utf8");

  const json = JSON.stringify(bundle);
  const gz = zlib.gzipSync(json, { level: 6 });
  const outPath = path.join(process.cwd(), "data", "livewire-prebuilt.json.gz");
  fs.writeFileSync(outPath, gz);

  const tBuild = Date.now() - t0;
  const tLoad0 = Date.now();
  const parsed = JSON.parse(zlib.gunzipSync(fs.readFileSync(outPath)).toString("utf8")) as PrebuiltLiveWireBundle;
  const tLoad = Date.now() - tLoad0;

  console.log(
    `Built livewire-prebuilt.json.gz + livewire-meta.json (${Math.round(metaJson.length / 1024)}KB) in ${tBuild}ms | rows=${parsed.records.length} | raw=${(json.length / 1048576).toFixed(2)}MB | gz=${(gz.length / 1048576).toFixed(2)}MB | cold gunzip+parse=${tLoad}ms`
  );
}

main();
