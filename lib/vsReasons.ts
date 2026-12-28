import {
  getCrossAdmitSubmissions,
  getAdmissionRecords,
  getAdmissionIdSet,
  getUniversityMaps,
  getTrackGroupBySlugOrName,
  submissionMatchesEntity,
  resolveSubmissionChoiceSide,
  type TrackGroupMeta,
} from "./dataStore";
import type { UniversityProfile } from "./types";
import { getReviewQualityBoost, isQuestionNoiseReview } from "./reviewQuality";

export interface VsReasonItem {
  id: string;
  user: string;
  year?: number;
  major?: string;
  admissionType?: string;
  specSummary?: string;
  verified: boolean;
  also: string;
  coAdmitted?: string[];
  text: string;
  likes: number;
  tags: string[];
  scope: "direct" | "school" | "curated";
  detailHref?: string;
}

export interface ReasonDriverStat {
  tag: string;
  count: number;
  pct: number;
}

export interface CuratedReasonRaw {
  id: string;
  user: string;
  verified: boolean;
  also: string;
  text: string;
  likes: number;
  tags: string[];
}

export interface ReasonSideDataset {
  items: VsReasonItem[];
  total: number;
  directCount: number;
  drivers: ReasonDriverStat[];
}

const DRIVER_RULES: Array<[RegExp, string]> = [
  [
    /장학|등록금|학비|전액|비용|scholarship|aid|tuition|cost|debt|full ride|money|financial/,
    "장학금·비용",
  ],
  [
    /캠퍼스|신촌|안암|관악|서울|송도|기숙사|통학|위치|교통|인프라|campus|location|city|weather|dorm|area|boston|nyc|bay area|california/,
    "캠퍼스·위치",
  ],
  [
    /학풍|자유|분위기|문화|동아리|선후배|vibe|culture|community|social|fit|collaborative|environment/,
    "학풍·분위기",
  ],
  [
    /전공|학과|커리큘럼|수업|강의|복수전공|융합|교수|major|curriculum|program|department|engineering|computer science|business|premed/,
    "전공·커리큘럼",
  ],
  [
    /취업|진로|동문|네트워크|아웃풋|인턴|로컬|career|job|alumni|network|placement|recruiting|wall street|tech|intern/,
    "진로·취업",
  ],
  [
    /내신|세특|자소서|면접|생기부|비교과|에세이|학종|정시|수능|수시|essay|gpa|sat|act|extracurricular|interview/,
    "입시팁·준비",
  ],
  [
    /연구|랩|대학원|석사|박사|의전|로스쿨|research|grad|phd|med school|law school/,
    "연구·대학원",
  ],
];

const DRIVER_TAG_SET = new Set(DRIVER_RULES.map(([, label]) => label));

function canonicalizeTag(raw: string): string | null {
  const t = raw.trim();
  if (!t || t.length > 18 || t === "공개 아카이브 실측") return null;
  if (/장학|학비|등록금|비용|재정/.test(t)) return "장학금·비용";
  if (/캠퍼스|입지|위치|서울|교통/.test(t)) return "캠퍼스·위치";
  if (/학풍|분위기|문화/.test(t)) return "학풍·분위기";
  if (/전공|커리큘럼|학과/.test(t)) return "전공·커리큘럼";
  if (/취업|진로|커리어|동문|네트워크/.test(t)) return "진로·취업";
  if (/연구|대학원/.test(t)) return "연구·대학원";
  if (/입시|면접|세특|내신|수능/.test(t)) return "입시팁·준비";
  return t;
}

function extractReasonTags(text: string, existing?: string[]): string[] {
  const set = new Set<string>();
  for (const raw of existing || []) {
    const canon = canonicalizeTag(raw);
    if (canon) set.add(canon);
    if (set.size >= 3) break;
  }
  const low = text.toLowerCase();
  for (const [rx, label] of DRIVER_RULES) {
    if (set.size >= 3) break;
    if (rx.test(low)) set.add(label);
  }
  return Array.from(set).slice(0, 3);
}

function normalizeTextKey(txt: string): string {
  return txt
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, "")
    .slice(0, 64);
}

export function computeDriverStats(items: VsReasonItem[]): ReasonDriverStat[] {
  if (items.length === 0) return [];
  const counts = new Map<string, number>();
  for (const item of items) {
    const uniqueTags = new Set(item.tags || []);
    for (const tg of uniqueTags) {
      if (tg === "공개 아카이브 실측") continue;
      counts.set(tg, (counts.get(tg) || 0) + 1);
    }
  }
  // Prefer canonical driver categories first, then frequency
  return Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const canonA = DRIVER_TAG_SET.has(a[0]) ? 1 : 0;
      const canonB = DRIVER_TAG_SET.has(b[0]) ? 1 : 0;
      return canonB - canonA;
    })
    .slice(0, 6)
    .map(([tag, count]) => ({
      tag,
      count,
      pct: Math.max(1, Math.round((count / items.length) * 100)),
    }));
}

export function buildAllReasonsForSide(params: {
  leftUni: UniversityProfile;
  rightUni: UniversityProfile;
  sideKey: "LEFT" | "RIGHT";
  verifiedOnly?: boolean;
  curatedRaw?: CuratedReasonRaw[];
}): ReasonSideDataset {
  const { leftUni, rightUni, sideKey, verifiedOnly = false, curatedRaw = [] } = params;
  const targetUni = sideKey === "LEFT" ? leftUni : rightUni;
  const targetTrack: TrackGroupMeta | undefined = getTrackGroupBySlugOrName(targetUni.slug);

  const allSubs = getCrossAdmitSubmissions();
  const subs = verifiedOnly ? allSubs.filter((s) => s.verified) : allSubs;
  const allAdmissions = getAdmissionRecords();
  const admIds = getAdmissionIdSet();

  const resolveDetailHref = (id: string) => {
    if (admIds.has(id)) return `/admissions/${id}`;
    if (id.startsWith("bridge-") && admIds.has(id.slice(7))) {
      return `/admissions/${id.slice(7)}`;
    }
    const lastDash = id.lastIndexOf("-");
    if (lastDash > 0) {
      const withAdm = `${id.slice(0, lastDash)}-adm-${id.slice(lastDash + 1)}`;
      if (admIds.has(withAdm)) return `/admissions/${withAdm}`;
    }
    if (id.startsWith("kr-dc-") && admIds.has(`kr-dc-adm-${id.slice(6)}`)) {
      return `/admissions/kr-dc-adm-${id.slice(6)}`;
    }
    if (id.startsWith("pub-") && admIds.has(`pub-adm-${id.slice(4)}`)) {
      return `/admissions/pub-adm-${id.slice(4)}`;
    }
    if (id.startsWith("legacy-ca-") && admIds.has(`legacy-adm-${id.slice(10)}`)) {
      return `/admissions/legacy-adm-${id.slice(10)}`;
    }
    if (id.startsWith("pub-kr-") && admIds.has(`pub-kr-adm-${id.slice(7)}`)) {
      return `/admissions/pub-kr-adm-${id.slice(7)}`;
    }
    if (id.startsWith("intl-") && admIds.has(`intl-adm-${id.slice(5)}`)) {
      return `/admissions/intl-adm-${id.slice(5)}`;
    }
    if (id.startsWith("w4-") && admIds.has(`w4-adm-${id.slice(3)}`)) {
      return `/admissions/w4-adm-${id.slice(3)}`;
    }
    if (id.startsWith("m5-") && admIds.has(`m5-adm-${id.slice(3)}`)) {
      return `/admissions/m5-adm-${id.slice(3)}`;
    }
    if (id.startsWith("g7-") && admIds.has(`g7-adm-${id.slice(3)}`)) {
      return `/admissions/g7-adm-${id.slice(3)}`;
    }
    if (id.startsWith("g8-") && admIds.has(`g8-adm-${id.slice(3)}`)) {
      return `/admissions/g8-adm-${id.slice(3)}`;
    }
    if (id.startsWith("g9-") && admIds.has(`g9-adm-${id.slice(3)}`)) {
      return `/admissions/g9-adm-${id.slice(3)}`;
    }
    if (id.startsWith("g10-") && admIds.has(`g10-adm-${id.slice(4)}`)) {
      return `/admissions/g10-adm-${id.slice(4)}`;
    }
    if (id.startsWith("g11-") && admIds.has(`g11-adm-${id.slice(4)}`)) {
      return `/admissions/g11-adm-${id.slice(4)}`;
    }
    return `/admissions/${encodeURIComponent(id)}`;
  };

  const { bySlug: uniBySlugMap, byName: uniByNameMap } = getUniversityMaps();
  const lookupUni = (slugOrName?: string) => {
    if (!slugOrName) return undefined;
    const k = slugOrName.trim().toLowerCase();
    return uniBySlugMap.get(k) || uniByNameMap.get(k);
  };
  const formatCleanUniLabel = (rawName: string, slugHint?: string) => {
    const u = lookupUni(slugHint) || lookupUni(rawName);
    if (!u) return rawName;
    return u.region === "KR" ? u.name.ko : u.name.en;
  };

  const out: VsReasonItem[] = [];
  const seenIds = new Set<string>();
  const seenTextKeys = new Set<string>();

  const pushIfNew = (item: VsReasonItem) => {
    const cleanText = (item.text || "").trim();
    if (cleanText.length < 12) return;
    if (isQuestionNoiseReview(cleanText)) return;
    const tKey = normalizeTextKey(cleanText);
    if (seenIds.has(item.id) || (tKey.length >= 16 && seenTextKeys.has(tKey))) return;
    seenIds.add(item.id);
    if (tKey.length >= 16) seenTextKeys.add(tKey);
    out.push({
      ...item,
      text: cleanText,
      tags: extractReasonTags(cleanText, item.tags),
    });
  };

  const subToReason = (
    s: (typeof subs)[number],
    scope: "direct" | "school"
  ): VsReasonItem => {
    const specSummary = [
      s.specs?.gpa ? `GPA ${s.specs.gpa}` : "",
      s.specs?.testScore || "",
      s.specs?.scholarship || "",
    ]
      .filter(Boolean)
      .join(" · ");
    const regLabel = formatCleanUniLabel(s.registeredUniversity, s.registeredSlug);
    const coList = (s.admittedUniversities || [])
      .map((uName, idx) => formatCleanUniLabel(uName, s.admittedSlugs?.[idx]))
      .filter((name) => name.toLowerCase() !== regLabel.toLowerCase());
    const dedupedCo = Array.from(new Set(coList)).slice(0, 5);

    return {
      id: `${scope}-${s.id}`,
      user: `${s.year || 2025} ${regLabel}`,
      year: s.year || undefined,
      major:
        s.registeredMajor && s.registeredMajor !== "Undecided"
          ? s.registeredMajor
          : undefined,
      admissionType:
        s.admissionType && s.admissionType !== "-" ? s.admissionType : undefined,
      specSummary: specSummary || undefined,
      verified: Boolean(s.verified),
      also: dedupedCo.join(", ") || `${leftUni.shortName}/${rightUni.shortName}`,
      coAdmitted: dedupedCo,
      text: (s.review || s.quote || "").trim(),
      likes: 0,
      tags: s.reasonTags || [],
      scope,
      detailHref: resolveDetailHref(s.id),
    };
  };

  // Tier 1: Direct pair submissions where student was admitted to BOTH & chose targetUni
  const directPairSubs = subs
    .filter((s) => {
      if (/^(?:ca|adm)-2027-/.test(s.id)) return false;
      if (!submissionMatchesEntity(s, leftUni) || !submissionMatchesEntity(s, rightUni)) {
        return false;
      }
      const text = (s.review || s.quote || "").trim();
      if (text.length < 18) return false;
      return resolveSubmissionChoiceSide(s, leftUni, rightUni) === sideKey;
    })
    .sort((a, b) => {
      const qDiff =
        getReviewQualityBoost(b.id, b.review || b.quote, b.subreddit) -
        getReviewQualityBoost(a.id, a.review || a.quote, a.subreddit);
      if (qDiff !== 0) return qDiff;
      const lenDiff = (b.review?.length || 0) - (a.review?.length || 0);
      if (lenDiff !== 0) return lenDiff;
      return (b.year || 0) - (a.year || 0);
    });

  for (const s of directPairSubs) {
    pushIfNew(subToReason(s, "direct"));
  }

  // Tier 2A: Other multi-offer submissions where student chose targetUni
  const matchesTargetRegistration = (s: (typeof subs)[number]) => {
    if (targetTrack) {
      const majorText = `${s.registeredMajor || ""} ${Object.values(s.admittedMajors || {}).join(" ")}`;
      return targetTrack.regex.test(majorText);
    }
    const regSlug = (s.registeredSlug || "").toLowerCase();
    if (regSlug && regSlug === targetUni.slug.toLowerCase()) return true;
    const regU = lookupUni(s.registeredUniversity);
    return Boolean(regU && regU.slug === targetUni.slug);
  };

  const schoolSubs = subs
    .filter((s) => {
      if (/^(?:ca|adm)-2027-/.test(s.id)) return false;
      const text = (s.review || s.quote || "").trim();
      if (text.length < 25) return false;
      return matchesTargetRegistration(s);
    })
    .sort((a, b) => {
      const qDiff =
        getReviewQualityBoost(b.id, b.review || b.quote, b.subreddit) -
        getReviewQualityBoost(a.id, a.review || a.quote, a.subreddit);
      if (qDiff !== 0) return qDiff;
      return (b.review?.length || 0) - (a.review?.length || 0);
    });

  for (const s of schoolSubs) {
    pushIfNew(subToReason(s, "school"));
  }

  // Tier 2B: Verified student reviews from all-admissions.json for targetUni
  const schoolAdmissions = allAdmissions
    .filter((a) => {
      if (/^adm-2027-/.test(a.id)) return false;
      if (verifiedOnly && a.source !== "verified") return false;
      const text = (a.review || "").trim();
      if (text.length < 25) return false;
      if (targetTrack) {
        return targetTrack.regex.test(a.major || "");
      }
      const u = lookupUni(a.universitySlug) || lookupUni(a.university);
      return Boolean(u && u.slug === targetUni.slug);
    })
    .sort((a, b) => {
      const qDiff =
        getReviewQualityBoost(b.id, b.review) - getReviewQualityBoost(a.id, a.review);
      if (qDiff !== 0) return qDiff;
      const coDiff = (b.alsoAdmitted?.length || 0) - (a.alsoAdmitted?.length || 0);
      if (coDiff !== 0) return coDiff;
      return (b.review?.length || 0) - (a.review?.length || 0);
    });

  for (const a of schoolAdmissions) {
    const gpaVal = a.gpa?.unweighted || a.gpa?.weighted || "";
    const testVal = a.testScores?.score
      ? a.testScores.type &&
        !a.testScores.score.toLowerCase().startsWith(a.testScores.type.toLowerCase())
        ? `${a.testScores.type} ${a.testScores.score}`
        : a.testScores.score
      : "";
    const specSummary = [gpaVal ? `GPA ${gpaVal}` : "", testVal]
      .filter(Boolean)
      .join(" · ");
    const regLabel = formatCleanUniLabel(a.university, a.universitySlug);
    const coList = (a.alsoAdmitted || [])
      .map((uName) => formatCleanUniLabel(uName))
      .filter((n) => n.toLowerCase() !== regLabel.toLowerCase());
    const dedupedCo = Array.from(new Set(coList)).slice(0, 5);
    pushIfNew({
      id: `adm-${a.id}`,
      user: `${a.year || 2025} ${regLabel}`,
      year: a.year || undefined,
      major: a.major && a.major !== "Undecided" ? a.major : undefined,
      admissionType:
        a.admissionType && a.admissionType !== "-" ? a.admissionType : undefined,
      specSummary: specSummary || undefined,
      verified: a.source === "verified",
      also: dedupedCo.join(", "),
      coAdmitted: dedupedCo,
      text: (a.review || "").trim(),
      likes: a.likes || 0,
      tags: [],
      scope: "school",
      detailHref: `/admissions/${a.id}`,
    });
  }

  // Tier 3: Curated summary blurbs (after real voices)
  for (const c of curatedRaw) {
    pushIfNew({
      id: c.id,
      user: c.user,
      verified: Boolean(c.verified),
      also: c.also,
      coAdmitted: c.also
        ? c.also
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : [],
      text: c.text,
      likes: c.likes || 0,
      tags: c.tags || [],
      scope: "curated",
    });
  }

  const directCount = out.filter((r) => r.scope === "direct").length;
  const drivers = computeDriverStats(out);

  return {
    items: out,
    total: out.length,
    directCount,
    drivers,
  };
}

export function queryPaginatedReasons(
  dataset: ReasonSideDataset,
  opts: {
    scope?: "all" | "direct";
    tag?: string;
    q?: string;
    sort?: "recommended" | "newest" | "detailed";
    page?: number;
    limit?: number;
  }
) {
  const scope = opts.scope === "direct" ? "direct" : "all";
  const tag = (opts.tag || "").trim();
  const q = (opts.q || "").trim().toLowerCase();
  const sort = opts.sort || "recommended";
  const limit = Math.min(30, Math.max(1, opts.limit || 10));

  let list = dataset.items.filter((item) => {
    if (scope === "direct" && item.scope !== "direct") return false;
    if (tag && tag !== "ALL" && !(item.tags || []).includes(tag)) return false;
    if (q) {
      const hay = [
        item.text,
        item.major || "",
        item.admissionType || "",
        item.specSummary || "",
        item.also || "",
        ...(item.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === "newest") {
    list = [...list].sort((a, b) => (b.year || 0) - (a.year || 0));
  } else if (sort === "detailed") {
    list = [...list].sort((a, b) => b.text.length - a.text.length);
  } else {
    // recommended: direct > school > curated, then verified + spec + richness
    const scopeRank = (s: VsReasonItem["scope"]) =>
      s === "direct" ? 3 : s === "school" ? 2 : 1;
    list = [...list].sort((a, b) => {
      const sr = scopeRank(b.scope) - scopeRank(a.scope);
      if (sr !== 0) return sr;
      const scoreA =
        getReviewQualityBoost(a.id.replace(/^(?:direct|school|adm)-/, ""), a.text) +
        (a.verified ? 2 : 0) +
        (a.specSummary ? 2 : 0) +
        (a.coAdmitted && a.coAdmitted.length > 0 ? 1 : 0) +
        Math.min(3, Math.floor(a.text.length / 120));
      const scoreB =
        getReviewQualityBoost(b.id.replace(/^(?:direct|school|adm)-/, ""), b.text) +
        (b.verified ? 2 : 0) +
        (b.specSummary ? 2 : 0) +
        (b.coAdmitted && b.coAdmitted.length > 0 ? 1 : 0) +
        Math.min(3, Math.floor(b.text.length / 120));
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (b.year || 0) - (a.year || 0);
    });
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, opts.page || 1));
  const start = (page - 1) * limit;
  const items = list.slice(start, start + limit);

  return {
    items,
    total,
    page,
    limit,
    totalPages,
    allTotal: dataset.total,
    directCount: dataset.directCount,
    drivers: dataset.drivers,
  };
}
