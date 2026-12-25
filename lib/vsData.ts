import {
  getUniversityOrTrackBySlugOrName,
  getTrackGroupBySlugOrName,
  submissionMatchesEntity,
  resolveSubmissionChoiceSide,
  getUniversities,
  getUniversityMaps,
  getCuratedMatchups,
  getCandidateSubmissionsForPair,
  getAdmissionIdSet,
} from "./dataStore";
import {
  buildAllReasonsForSide,
  queryPaginatedReasons,
  type CuratedReasonRaw,
  type VsReasonItem,
} from "./vsReasons";
import { fetchLiveCrossAdmitsFromSupabase } from "./supabase";
import { getReviewQualityBoost } from "./reviewQuality";
import type {
  CrossAdmitSubmission,
  LocalizedText,
  UniversityProfile,
  WorldRegion,
} from "./types";

export interface VsPairPayload {
  success: true;
  pairSlug: string;
  left: UniversityProfile;
  right: UniversityProfile;
  isTrackLeft: boolean;
  isTrackRight: boolean;
  rawPageHref: string;
  stats: {
    leftPct: number;
    rightPct: number;
    choseLeft: number;
    choseRight: number;
    totalAdmitted: number;
    ciMargin: string;
    dataSource: "curated" | "direct" | "none" | "estimated";
    matchedComparisonId: string | null;
  };
  subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }>;
  reasonsLeft: VsReasonItem[];
  reasonsRight: VsReasonItem[];
  reasonsMeta: {
    leftTotal: number;
    leftDirectCount: number;
    leftDrivers: ReturnType<typeof buildAllReasonsForSide>["drivers"];
    rightTotal: number;
    rightDirectCount: number;
    rightDrivers: ReturnType<typeof buildAllReasonsForSide>["drivers"];
  };
  pairSubmissions: Array<
    CrossAdmitSubmission & {
      detailHref?: string;
      choiceSide?: "LEFT" | "RIGHT" | "OTHER";
      registeredNameLocalized?: LocalizedText;
      registeredRegion?: WorldRegion;
      registeredLogoUrl?: string;
      admittedDetails?: Array<{
        name: LocalizedText;
        displayName: string;
        shortName: string;
        slug?: string;
        major?: string;
        region?: WorldRegion;
        logoUrl?: string;
      }>;
    }
  >;
  totalPairSubmissionsCount: number;
  relatedPairs: Array<{
    pairSlug: string;
    leftName: { ko: string; en: string; zh: string; ja: string };
    rightName: { ko: string; en: string; zh: string; ja: string };
    leftShort: string;
    rightShort: string;
  }>;
}

/**
 * Trim heavy lounge/video/gallery fields from UniversityProfile for fast VS payload (<40KB!)
 */
function trimUniversityForVs(u: UniversityProfile): UniversityProfile {
  return {
    ...u,
    majors: (u.majors || []).slice(0, 60),
    notices: (u.notices || []).slice(0, 5),
    news: (u.news || []).slice(0, 5),
    freePosts: [],
    lifeQA: [],
    careerPosts: [],
    youtube: [],
    gallery: [],
  };
}

function resolveDetailHref(id: string, admIds: Set<string>): string {
  if (admIds.has(id)) return `/admissions/${id}`;
  if (id.startsWith("bridge-")) {
    const base = id.slice(7);
    if (admIds.has(base)) return `/admissions/${base}`;
  }
  const idx = id.lastIndexOf("-");
  if (idx > 0) {
    const withAdm = `${id.slice(0, idx)}-adm-${id.slice(idx + 1)}`;
    if (admIds.has(withAdm)) return `/admissions/${withAdm}`;
  }
  const prefixes: Array<[string, string]> = [
    ["kr-snumed-", "kr-snumed-adm-"],
    ["kr-snuyon-", "kr-snuyon-adm-"],
    ["kr-snuku-", "kr-snuku-adm-"],
    ["kr-reg-", "kr-reg-adm-"],
    ["kr-dc-", "kr-dc-adm-"],
    ["pub-kr-", "pub-kr-adm-"],
    ["pub-", "pub-adm-"],
    ["legacy-ca-", "legacy-adm-"],
    ["intl-", "intl-adm-"],
    ["w4-", "w4-adm-"],
    ["m5-", "m5-adm-"],
    ["g7-", "g7-adm-"],
    ["g8-", "g8-adm-"],
    ["g9-", "g9-adm-"],
    ["g10-", "g10-adm-"],
    ["g11-", "g11-adm-"],
  ];
  for (const [p, repl] of prefixes) {
    if (id.startsWith(p)) {
      const cand = `${repl}${id.slice(p.length)}`;
      if (admIds.has(cand)) return `/admissions/${cand}`;
    }
  }
  return `/admissions/${encodeURIComponent(id)}`;
}

export async function buildVsPairData(options: {
  leftParam: string;
  rightParam: string;
  verifiedOnly?: boolean;
  includeLiveSupabase?: boolean;
  maxSubmissions?: number;
}): Promise<VsPairPayload | null> {
  const {
    leftParam,
    rightParam,
    verifiedOnly = false,
    includeLiveSupabase = false,
    maxSubmissions = 120,
  } = options;

  const leftUni = getUniversityOrTrackBySlugOrName(leftParam);
  const rightUni = getUniversityOrTrackBySlugOrName(rightParam);
  if (!leftUni || !rightUni) return null;

  const leftTrack = getTrackGroupBySlugOrName(leftUni.slug);
  const rightTrack = getTrackGroupBySlugOrName(rightUni.slug);

  // Fast O(42) lookup directly on curated matchups (NEVER runs buildAllComparisons!)
  const curatedList = getCuratedMatchups();
  const curated = curatedList.find(
    (m) =>
      (m.leftSlug === leftUni.slug && m.rightSlug === rightUni.slug) ||
      (m.leftSlug === rightUni.slug && m.rightSlug === leftUni.slug)
  );

  // Live Supabase fetch only on API route (never blocks static/ISR SSR!)
  const liveSubs = includeLiveSupabase ? await fetchLiveCrossAdmitsFromSupabase() : [];
  const candidateSubs = getCandidateSubmissionsForPair(leftUni, rightUni, liveSubs);
  const subs = verifiedOnly ? candidateSubs.filter((s) => s.verified) : candidateSubs;

  const directMatchedSubs = subs.filter(
    (s) =>
      !/^(?:ca|adm)-2027-/.test(s.id) &&
      submissionMatchesEntity(s, leftUni) &&
      submissionMatchesEntity(s, rightUni)
  );

  let directChoseLeft = 0;
  let directChoseRight = 0;
  for (const s of directMatchedSubs) {
    const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
    if (side === "LEFT") directChoseLeft++;
    else if (side === "RIGHT") directChoseRight++;
  }
  const directDecisiveTotal = directChoseLeft + directChoseRight;

  let leftPct = 0;
  let rightPct = 0;
  let totalAdmitted = 0;
  let choseLeft = 0;
  let choseRight = 0;
  let dataSource: "curated" | "direct" | "none" | "estimated" = "none";
  let ciMargin = "데이터 없음";
  let matchedComparisonId: string | null = null;
  let subBreakdown: Array<{ label: string; leftPct: number; rightPct: number; n: number }> = [];
  let curatedReasonsLeftRaw: CuratedReasonRaw[] = [];
  let curatedReasonsRightRaw: CuratedReasonRaw[] = [];

  if (curated) {
    const flipped = curated.leftSlug === rightUni.slug && curated.rightSlug === leftUni.slug;
    matchedComparisonId = curated.id;
    subBreakdown = (curated.subBreakdown || []).map((b) =>
      flipped ? { ...b, leftPct: b.rightPct, rightPct: b.leftPct } : b
    );
    curatedReasonsLeftRaw = flipped ? curated.reasonsRight || [] : curated.reasonsLeft || [];
    curatedReasonsRightRaw = flipped ? curated.reasonsLeft || [] : curated.reasonsRight || [];
  }

  if (directDecisiveTotal > 0) {
    choseLeft = directChoseLeft;
    choseRight = directChoseRight;
    totalAdmitted = directDecisiveTotal;
    leftPct = Math.round((choseLeft / totalAdmitted) * 1000) / 10;
    rightPct = Number((100 - leftPct).toFixed(1));
    const margin =
      Math.round(1.96 * Math.sqrt((leftPct * (100 - leftPct)) / totalAdmitted) * 10) / 10;
    ciMargin = `±${margin.toFixed(1)}%`;
    dataSource = curated ? "curated" : "direct";
  } else if (curated) {
    const baseL = verifiedOnly ? curated.baseLeftVer : curated.baseLeftAll;
    const baseR = verifiedOnly ? curated.baseRightVer : curated.baseRightAll;
    const flipped = curated.leftSlug === rightUni.slug && curated.rightSlug === leftUni.slug;
    choseLeft = flipped ? baseR : baseL;
    choseRight = flipped ? baseL : baseR;
    totalAdmitted = choseLeft + choseRight;
    if (totalAdmitted > 0) {
      leftPct = Math.round((choseLeft / totalAdmitted) * 1000) / 10;
      rightPct = Number((100 - leftPct).toFixed(1));
      const margin =
        Math.round(1.96 * Math.sqrt((leftPct * (100 - leftPct)) / totalAdmitted) * 10) / 10;
      ciMargin = `±${margin.toFixed(1)}%`;
      dataSource = "curated";
    }
  }

  if (totalAdmitted === 0) {
    leftPct = 0;
    rightPct = 0;
    ciMargin = "데이터 없음";
    dataSource = "none";
  }

  // Dedupe & rank submissions cleanly — STRICTLY show students admitted to BOTH left & right
  // who actually chose LEFT or RIGHT (matches scoreboard n = choseLeft + choseRight 1:1!)
  const seenSeedKeys = new Set<string>();
  const matchedPairSubs = subs
    .filter((s) => {
      if (!submissionMatchesEntity(s, leftUni) || !submissionMatchesEntity(s, rightUni)) {
        return false;
      }
      const side = resolveSubmissionChoiceSide(s, leftUni, rightUni);
      if (side !== "LEFT" && side !== "RIGHT") {
        return false;
      }
      if (/^(?:ca|adm)-2027-/.test(s.id)) {
        const key = `${s.registeredSlug || s.registeredUniversity}|${s.registeredMajor}|${(
          s.review ||
          s.quote ||
          ""
        ).slice(0, 40)}`;
        if (seenSeedKeys.has(key)) return false;
        seenSeedKeys.add(key);
      }
      return true;
    })
    .sort((a, b) => {
      const mixId = (s: string) => {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      };
      const isSeedA = /^(?:ca|adm)-2027-/.test(a.id) ? 1 : 0;
      const isSeedB = /^(?:ca|adm)-2027-/.test(b.id) ? 1 : 0;
      if (isSeedA !== isSeedB) return isSeedA - isSeedB;
      const sideA = resolveSubmissionChoiceSide(a, leftUni, rightUni);
      const sideB = resolveSubmissionChoiceSide(b, leftUni, rightUni);
      const directA = sideA === "LEFT" || sideA === "RIGHT" ? 20 : 0;
      const directB = sideB === "LEFT" || sideB === "RIGHT" ? 20 : 0;
      const tierA = Math.floor(
        (directA +
          getReviewQualityBoost(a.id, a.review || a.quote, a.subreddit) +
          (a.review && a.review.length >= 25 ? 4 : a.review && a.review.length >= 8 ? 2 : 0) +
          (a.specs?.gpa || a.specs?.testScore ? 3 : 0)) / 4
      );
      const tierB = Math.floor(
        (directB +
          getReviewQualityBoost(b.id, b.review || b.quote, b.subreddit) +
          (b.review && b.review.length >= 25 ? 4 : b.review && b.review.length >= 8 ? 2 : 0) +
          (b.specs?.gpa || b.specs?.testScore ? 3 : 0)) / 4
      );
      if (tierB !== tierA) return tierB - tierA;
      return mixId(a.id) - mixId(b.id);
    });

  const admIds = getAdmissionIdSet();
  const { bySlug, byName } = getUniversityMaps();
  const lookupUni = (slugOrName?: string) => {
    if (!slugOrName) return undefined;
    const k = slugOrName.trim().toLowerCase();
    return bySlug.get(k) || byName.get(k);
  };

  const leftReasonsDataset = buildAllReasonsForSide({
    leftUni,
    rightUni,
    sideKey: "LEFT",
    verifiedOnly,
    curatedRaw: curatedReasonsLeftRaw,
  });
  const rightReasonsDataset = buildAllReasonsForSide({
    leftUni,
    rightUni,
    sideKey: "RIGHT",
    verifiedOnly,
    curatedRaw: curatedReasonsRightRaw,
  });

  const reasonsLeft = queryPaginatedReasons(leftReasonsDataset, {
    sort: "recommended",
    page: 1,
    limit: 3,
  }).items;
  const reasonsRight = queryPaginatedReasons(rightReasonsDataset, {
    sort: "recommended",
    page: 1,
    limit: 3,
  }).items;

  const reasonsMeta = {
    leftTotal: leftReasonsDataset.total,
    leftDirectCount: leftReasonsDataset.directCount,
    leftDrivers: leftReasonsDataset.drivers,
    rightTotal: rightReasonsDataset.total,
    rightDirectCount: rightReasonsDataset.directCount,
    rightDrivers: rightReasonsDataset.drivers,
  };

  const pairSubmissions = matchedPairSubs.slice(0, maxSubmissions).map((s) => {
    const regU = lookupUni(s.registeredSlug) || lookupUni(s.registeredUniversity);
    const admittedDetails = (s.admittedUniversities || []).map((rawName, idx) => {
      const u = lookupUni(s.admittedSlugs?.[idx]) || lookupUni(rawName);
      const majorVal =
        s.admittedMajors?.[rawName] ||
        (u?.name.ko ? s.admittedMajors?.[u.name.ko] : undefined) ||
        (u?.slug ? s.admittedMajors?.[u.slug] : undefined) ||
        (s.admittedSlugs?.[idx] ? s.admittedMajors?.[s.admittedSlugs[idx]] : undefined);
      return {
        name: u?.name || { ko: rawName, en: rawName, zh: rawName, ja: rawName },
        displayName: u ? (u.region === "KR" ? u.name.ko : u.name.en) : rawName,
        shortName: u?.shortName || rawName,
        slug: u?.slug || s.admittedSlugs?.[idx],
        major: majorVal && !/^(전공\s*미상|미정|undecided|unknown|-)$/i.test(majorVal.trim()) ? majorVal.trim() : undefined,
        region: u?.region,
        logoUrl: u?.logoUrl,
      };
    });
    return {
      ...s,
      registeredUniversity: regU
        ? regU.region === "KR"
          ? regU.name.ko
          : regU.name.en
        : s.registeredUniversity,
      registeredNameLocalized: regU?.name,
      registeredRegion: regU?.region,
      registeredLogoUrl: regU?.logoUrl,
      admittedUniversities: admittedDetails.map((d) => d.displayName),
      admittedDetails,
      choiceSide: resolveSubmissionChoiceSide(s, leftUni, rightUni),
      detailHref: resolveDetailHref(s.id, admIds),
    };
  });

  const rawPageHref =
    leftTrack && rightTrack
      ? `/raw?track=${encodeURIComponent(leftTrack.slug)}&q=${encodeURIComponent(rightTrack.rawQuery)}`
      : leftTrack
      ? `/raw?school=${encodeURIComponent(rightUni.slug)}&q=${encodeURIComponent(leftTrack.rawQuery)}`
      : rightTrack
      ? `/raw?school=${encodeURIComponent(leftUni.slug)}&q=${encodeURIComponent(rightTrack.rawQuery)}`
      : `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(rightUni.slug)}`;

  const allUnis = getUniversities();
  const KR_4YR_WOMEN = new Set(["ewha", "sookmyung", "sungshin", "duksung", "dongduk", "swu"]);
  const KR_2YR_RX =
    /전문대|보건대|공업전문|기능대|폴리텍|방송예술|계원예술|청강문화|부천대|동양미래|인하공전|명지전문|서일대|한양여대|배화여대|숭의여대|삼육보건|제주한라|동의과학|영진전문|경남정보|울산과학|재능대|동서울대|신구대|연성대|유한대|대림대|경복대|오산대|여주대|수원과학|수원여자|동남보건|농수산|농협|서울여자간호/;
  const KR_CYBER_RX = /사이버대|방송통신|디지털대학|원격/;
  const getKrPeerGroup = (u: { slug: string; region: string; name: { ko: string } }) => {
    if (u.region !== "KR") return "global";
    const ko = u.name.ko || "";
    if (KR_CYBER_RX.test(ko)) return "kr-cyber";
    if (!KR_4YR_WOMEN.has(u.slug) && KR_2YR_RX.test(ko)) return "kr-2yr";
    return "kr-4yr";
  };
  const leftGroup = getKrPeerGroup(leftUni);
  const rightGroup = getKrPeerGroup(rightUni);

  const peers = allUnis
    .filter(
      (u) =>
        u.slug !== leftUni.slug &&
        u.slug !== rightUni.slug &&
        (u.region === leftUni.region || u.region === rightUni.region) &&
        (getKrPeerGroup(u) === leftGroup || getKrPeerGroup(u) === rightGroup)
    )
    .sort(
      (a, b) =>
        Math.abs(a.yieldRate - leftUni.yieldRate) - Math.abs(b.yieldRate - leftUni.yieldRate)
    )
    .slice(0, 6);

  const relatedPairs = peers.map((p, idx) => {
    const anchor = idx % 2 === 0 ? leftUni : rightUni;
    return {
      pairSlug: `${anchor.slug}-vs-${p.slug}`,
      leftName: anchor.name,
      rightName: p.name,
      leftShort: anchor.shortName,
      rightShort: p.shortName,
    };
  });

  if (leftTrack || rightTrack) {
    const siblingTracks = [
      { slug: "med", name: "의대 (전국 의예과)", short: "의대" },
      { slug: "dent", name: "치대 (전국 치의예과)", short: "치대" },
      { slug: "pharm", name: "약대 (전국 약학과)", short: "약대" },
      { slug: "oriental", name: "한의대 (전국 한의예과)", short: "한의대" },
    ].filter((t) => t.slug !== leftUni.slug && t.slug !== rightUni.slug);
    const anchorUni = leftTrack ? rightUni : leftUni;
    for (const st of siblingTracks) {
      relatedPairs.unshift({
        pairSlug: `${st.slug}-vs-${anchorUni.slug}`,
        leftName: { ko: st.name, en: st.name, zh: st.name, ja: st.name },
        rightName: anchorUni.name,
        leftShort: st.short,
        rightShort: anchorUni.shortName,
      });
    }
    relatedPairs.splice(6);
  }

  return {
    success: true,
    pairSlug: `${leftUni.slug}-vs-${rightUni.slug}`,
    left: trimUniversityForVs(leftUni),
    right: trimUniversityForVs(rightUni),
    isTrackLeft: Boolean(leftTrack),
    isTrackRight: Boolean(rightTrack),
    rawPageHref,
    stats: {
      leftPct,
      rightPct,
      choseLeft,
      choseRight,
      totalAdmitted,
      ciMargin,
      dataSource,
      matchedComparisonId,
    },
    subBreakdown,
    reasonsLeft,
    reasonsRight,
    reasonsMeta,
    pairSubmissions,
    totalPairSubmissionsCount: matchedPairSubs.length,
    relatedPairs,
  };
}
