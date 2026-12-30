import {
  buildAllComparisons,
  getAdmissionRecords,
  getCrossAdmitSubmissions,
  getTrackGroupConfigs,
  getUniversities,
  type ComputedComparison,
} from "./dataStore";
import type { LiveWireRecord, LiveWireSchoolBadge } from "@/app/api/livewire/route";
import type { UniversityProfile, WorldRegion } from "./types";

export interface PickerUniversity {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode: string;
  region: WorldRegion;
  city: string;
  color: string;
  logoUrl?: string;
  yieldRate: number;
  members: number;
  hasMedical: boolean;
}

export interface HomeFeaturedVideo {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  views?: string;
  duration?: string;
  tag?: string;
  univSlug: string;
  univShort: string;
  univName: { ko: string; en: string; zh: string; ja: string };
  univRegion: WorldRegion;
  univCountryCode: string;
  univColor: string;
  univLogoUrl?: string;
}

export interface HomeSsrSnapshot {
  comparisons: ComputedComparison[];
  universities: PickerUniversity[];
  featuredRecords: LiveWireRecord[];
  featuredVideos: HomeFeaturedVideo[];
  totalVideoCount: number;
  videoSchoolCount: number;
  totalRawCount: number;
  multiOfferCount: number;
}

const REGIONAL_KR_SLUGS = new Set([
  "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu", "gnu", "kangwon", "jejunu",
  "pknu", "yu", "kmu", "donga", "chosun", "wku", "ulsan-med", "hallym", "sch",
  "inje", "handong", "koreatech", "changwon-u", "snue", "ginue", "knue",
]);

const ULTRA_ELITE_SLUGS = new Set([
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang", "med", "dent", "pharm", "oriental",
  "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn", "cornell", "brown", "dartmouth", "caltech", "uchicago", "uc-berkeley", "ucla",
  "oxford", "cambridge", "imperial", "lse", "ucl",
  "utokyo", "kyoto", "waseda", "keio",
  "tsinghua", "peking", "fudan", "sjtu",
  "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur",
]);

let cachedSnapshot: { key: string; value: HomeSsrSnapshot } | null = null;

/**
 * Ultra-fast server-side snapshot for Home (/) and /en SSR hydration.
 * Eliminates the 3-step client waterfall & 27MB JSON download on first paint!
 */
export function buildHomeSsrSnapshot(): HomeSsrSnapshot {
  const allUnis = getUniversities();
  const subs = getCrossAdmitSubmissions();
  const adms = getAdmissionRecords();
  const key = `${allUnis.length}:${subs.length}:${adms.length}:${subs[0]?.id || ""}`;
  if (cachedSnapshot && cachedSnapshot.key === key) {
    return cachedSnapshot.value;
  }

  const tracks = getTrackGroupConfigs().map((t) => t.profile);
  // Keep SSR picker lean (~185 top regional & flagship schools); client lazily hydrates full 5,353 picker list!
  const sortedByYield = [...allUnis].sort((a, b) => (b.yieldRate || 0) - (a.yieldRate || 0));
  const perRegUniCount = new Map<string, number>();
  const ssrUnis: UniversityProfile[] = [];
  for (const u of sortedByYield) {
    const cap = u.region === "KR" ? 36 : u.region === "US" ? 26 : 16;
    const cnt = perRegUniCount.get(u.region) || 0;
    if (cnt >= cap) continue;
    perRegUniCount.set(u.region, cnt + 1);
    ssrUnis.push(u);
  }
  const universities: PickerUniversity[] = [...tracks, ...ssrUnis].map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    country: u.country,
    countryCode: u.countryCode,
    region: u.region,
    city: u.city,
    color: u.color,
    logoUrl: u.logoUrl,
    yieldRate: u.yieldRate,
    members: u.members,
    hasMedical: u.hasMedical,
  }));

  const allComparisons = buildAllComparisons(false);
  const uniRegionBySlug = new Map(allUnis.map((u) => [u.slug, u.region]));
  const isDisplayableComp = (c: ComputedComparison) =>
    Boolean(c.isCurated) || (c.percentage1 !== 100 && c.percentage2 !== 100);
  const isNonEliteComp = (c: ComputedComparison) =>
    Boolean(c.slug1 && c.slug2 && !ULTRA_ELITE_SLUGS.has(c.slug1) && !ULTRA_ELITE_SLUGS.has(c.slug2));

  // Prioritize diverse non-elite mid-tier & regional matchups with solid real sample data first!
  const topComp: ComputedComparison[] = [];
  const seenCompId = new Set<string>();
  const addComp = (c: ComputedComparison) => {
    if (seenCompId.has(c.id)) return;
    seenCompId.add(c.id);
    topComp.push(c);
  };

  // 1. Seed diverse solid-sample non-elite matchups per region (KR: 36, US: 22, JP: 16, EU/UK: 16, others: 8)
  const midRegionCaps: Array<[WorldRegion, number, number]> = [
    ["KR", 36, 10],
    ["US", 22, 8],
    ["JP", 16, 6],
    ["EU", 14, 8],
    ["UK", 10, 8],
    ["CA", 8, 4],
    ["CN", 8, 6],
    ["IN", 8, 4],
    ["LATAM", 10, 6],
    ["ASIA", 10, 6],
    ["MEA", 8, 4],
  ];
  for (const [targetReg, cap, minN] of midRegionCaps) {
    let added = 0;
    for (const c of allComparisons) {
      if (added >= cap) break;
      if (seenCompId.has(c.id) || !isDisplayableComp(c) || !isNonEliteComp(c) || c.totalAdmitted < minN) {
        continue;
      }
      const r1 = c.slug1 ? uniRegionBySlug.get(c.slug1) : undefined;
      const r2 = c.slug2 ? uniRegionBySlug.get(c.slug2) : undefined;
      if (r1 !== targetReg && r2 !== targetReg) continue;
      addComp(c);
      added++;
    }
  }

  // 2. Also guarantee every region has at least 6 displayable pairs + top 12 overall flagships for search/fallback
  const perRegionCompCount = new Map<string, number>();
  for (const c of topComp) {
    const r1 = c.slug1 ? uniRegionBySlug.get(c.slug1) : undefined;
    const r2 = c.slug2 ? uniRegionBySlug.get(c.slug2) : undefined;
    if (r1) perRegionCompCount.set(r1, (perRegionCompCount.get(r1) || 0) + 1);
    if (r2 && r2 !== r1) perRegionCompCount.set(r2, (perRegionCompCount.get(r2) || 0) + 1);
  }
  const requiredRegions: WorldRegion[] = ["JP", "CN", "UK", "EU", "IN", "LATAM", "MEA", "ASIA", "US", "KR"];
  for (const targetReg of requiredRegions) {
    for (const c of allComparisons) {
      if ((perRegionCompCount.get(targetReg) || 0) >= 6) break;
      if (seenCompId.has(c.id) || !isDisplayableComp(c)) continue;
      const r1 = c.slug1 ? uniRegionBySlug.get(c.slug1) : undefined;
      const r2 = c.slug2 ? uniRegionBySlug.get(c.slug2) : undefined;
      if (r1 !== targetReg && r2 !== targetReg) continue;
      addComp(c);
      perRegionCompCount.set(targetReg, (perRegionCompCount.get(targetReg) || 0) + 1);
    }
  }
  for (const c of allComparisons.slice(0, 12)) {
    if (isDisplayableComp(c)) addComp(c);
  }
  const comparisons: ComputedComparison[] = topComp.map((c) => ({
    ...c,
    reasonsLeft: [],
    reasonsRight: [],
    subBreakdown: [],
  }));

  // Ensure every university referenced by SSR comparisons or Hero default presets is included in `universities` immediately (no undefined region before lazy picker load!)
  const ssrUniSlugs = new Set(universities.map((u) => u.slug));
  const mustIncludeSlugs = new Set<string>([
    // Major Korean 4-year flagships, ISTs, regional nationals & popular branches (0ms instant VS picker!)
    "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang",
    "cau", "khu", "khu-global-campus", "hufs", "khu-global", "uos",
    "konkuk", "dongguk", "hongik", "ewha", "sookmyung",
    "gist", "dgist", "unist", "kentech",
    "ajou", "inha", "kookmin", "soongsil", "sejong", "dankook", "kwangwoon", "myongji", "sangmyung",
    "catholic-med", "ulsan-med", "gachon", "seoultech", "hanyang-erica", "korea-sejong", "yonsei-mirae",
    "pnu", "knu", "jnu", "cnu-daejeon", "jbnu", "cbnu", "gnu", "kangwon", "jejunu",
    "pknu", "donga", "deu", "ks-kr", "baekseok", "hoseo", "hannam", "sunmoon", "sch",
    "inu", "kyonggi", "suwon-u", "kangnam-u", "yongin-u", "anyang-u", "sungkyul", "hanbat", "kongju",
    "inhatc", "dongyang", "mjc", "chungkang", "kaywon", "chosun", "wku", "daegu-u", "kmu",
    "snue", "karts", "knpu", "seoularts", "dima", "handong", "koreatech",
    // Japan & Greater China
    "utokyo", "kyoto", "waseda", "keio", "osaka", "tohoku", "hitotsubashi", "nagoya", "kyushu", "science-tokyo",
    "meiji", "aoyama", "rikkyo", "chuo", "hosei", "doshisha", "ritsumeikan", "kansai", "kwansei",
    "nihon-u", "toyo-jp", "kindai", "ryukoku-u", "komazawa-u", "senshu-u", "chiba", "tsukuba", "ynu", "musabi", "tamabi", "kobe", "hokkaido",
    "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "hku", "hkust", "cuhk",
    // India, LatAm, MEA, Asia-Pacific
    "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "iisc", "bits-pilani", "iiit-hyderabad", "nit-trichy",
    "usp", "unicamp", "fgv", "unam", "tec-monterrey", "itam", "uc-chile", "uchile", "uniandes", "unal", "uba",
    "nus", "ntu-sg", "kaust", "kfupm", "koc", "metu", "unimelb", "usyd",
    // US, UK, Canada & Europe
    "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn", "cornell", "brown", "dartmouth",
    "uchicago", "duke", "northwestern", "jhu", "caltech", "uc-berkeley", "ucla", "ucsd", "uci", "ucsb",
    "usc", "nyu", "cmu", "umich", "ut-austin", "gatech", "bu",
    "oxford", "cambridge", "imperial", "ucl", "lse", "edinburgh", "kcl",
    "eth-zurich", "epfl", "tum", "lmu-munich", "sorbonne", "polytechnique", "hec-paris", "sciences-po",
    "utoronto", "waterloo", "ubc", "mcgill",
  ]);
  for (const c of comparisons) {
    if (c.slug1) mustIncludeSlugs.add(c.slug1);
    if (c.slug2) mustIncludeSlugs.add(c.slug2);
  }
  const allUniBySlug = new Map(allUnis.map((u) => [u.slug, u]));
  for (const slug of mustIncludeSlugs) {
    if (ssrUniSlugs.has(slug)) continue;
    const u = allUniBySlug.get(slug);
    if (!u) continue;
    ssrUniSlugs.add(u.slug);
    universities.push({
      slug: u.slug,
      name: u.name,
      shortName: u.shortName,
      country: u.country,
      countryCode: u.countryCode,
      region: u.region,
      city: u.city,
      color: u.color,
      logoUrl: u.logoUrl,
      yieldRate: u.yieldRate,
      members: u.members,
      hasMedical: u.hasMedical,
    });
  }

  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of allUnis) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) byName.set(stripped, u);
  }
  const findU = (k?: string) => {
    if (!k) return undefined;
    const low = k.trim().replace(/’/g, "'").toLowerCase();
    return bySlug.get(low) || byName.get(low) || byName.get(low.replace(/\([^)]*캠\)$/, "").trim());
  };
  const toBadges = (names?: string[], slugs?: string[], skipSlug?: string): LiveWireSchoolBadge[] => {
    const out: LiveWireSchoolBadge[] = [];
    const seen = new Set<string>(skipSlug ? [skipSlug.toLowerCase()] : []);
    const nArr = names || [];
    const sArr = slugs || [];
    const len = Math.max(nArr.length, sArr.length);
    for (let i = 0; i < len; i++) {
      const u = findU(sArr[i]) || findU(nArr[i]);
      const nm = nArr[i] || u?.name.en || sArr[i];
      if (!nm) continue;
      const k = (u?.slug || nm).toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : nm,
        nameLocalized: u?.name,
        slug: u?.slug,
        shortName: u?.shortName || nm.slice(0, 8),
        color: u?.color || "#334155",
        logoUrl: u?.logoUrl,
        region: u?.region,
        country: u?.country,
        countryCode: u?.countryCode,
      });
    }
    return out;
  };

  const admIdSet = new Set(adms.map((a) => a.id));
  const resolveDetail = (id: string) => {
    if (admIdSet.has(id)) return `/admissions/${id}`;
    if (id.startsWith("bridge-") && admIdSet.has(id.slice(7))) return `/admissions/${id.slice(7)}`;
    const lastDash = id.lastIndexOf("-");
    if (lastDash > 0) {
      const withAdm = `${id.slice(0, lastDash)}-adm-${id.slice(lastDash + 1)}`;
      if (admIdSet.has(withAdm)) return `/admissions/${withAdm}`;
    }
    if (id.startsWith("kr-snumed-") && admIdSet.has(`kr-snumed-adm-${id.slice(10)}`))
      return `/admissions/kr-snumed-adm-${id.slice(10)}`;
    if (id.startsWith("kr-snuyon-") && admIdSet.has(`kr-snuyon-adm-${id.slice(10)}`))
      return `/admissions/kr-snuyon-adm-${id.slice(10)}`;
    if (id.startsWith("kr-snuku-") && admIdSet.has(`kr-snuku-adm-${id.slice(9)}`))
      return `/admissions/kr-snuku-adm-${id.slice(9)}`;
    if (id.startsWith("kr-reg-") && admIdSet.has(`kr-reg-adm-${id.slice(7)}`))
      return `/admissions/kr-reg-adm-${id.slice(7)}`;
    if (id.startsWith("legacy-ca-") && admIdSet.has(`legacy-adm-${id.slice(10)}`))
      return `/admissions/legacy-adm-${id.slice(10)}`;
    const m = id.match(/^([a-z0-9]+)-(.+)$/i);
    if (m && admIdSet.has(`${m[1]}-adm-${m[2]}`)) return `/admissions/${m[1]}-adm-${m[2]}`;
    return `/admissions/${encodeURIComponent(id)}`;
  };

  // Build ~64 rich, diverse featured records in < 15ms without walking all 9,000+ objects!
  const featured: LiveWireRecord[] = [];
  const seenIds = new Set<string>();

  const pushSub = (s: (typeof subs)[number]) => {
    if (seenIds.has(s.id)) return;
    seenIds.add(s.id);
    const u = findU(s.registeredSlug) || findU(s.registeredUniversity);
    const regRegion: WorldRegion = u?.region || (/[가-힣]/.test(s.registeredUniversity) ? "KR" : "US");
    const also = toBadges(s.admittedUniversities, s.admittedSlugs, u?.slug || s.registeredUniversity);
    const wl = toBadges(s.waitlistedUniversities, s.waitlistedSlugs);
    const rej = toBadges(s.rejectedUniversities, s.rejectedSlugs);
    const rev = s.review || s.quote || "";
    featured.push({
      id: s.id,
      detailHref: resolveDetail(s.id),
      registeredUniversity: u ? (u.region === "KR" ? u.name.ko : u.name.en) : s.registeredUniversity,
      registeredNameLocalized: u?.name,
      registeredSlug: u?.slug || s.registeredSlug,
      registeredShort: u?.shortName || s.registeredUniversity.slice(0, 8),
      registeredColor: u?.color || "#18181B",
      registeredLogoUrl: u?.logoUrl,
      registeredRegion: regRegion,
      registeredCountry: u?.country || (regRegion === "KR" ? "South Korea" : "United States"),
      registeredCountryCode: u?.countryCode || (regRegion === "KR" ? "KR" : "US"),
      major: s.registeredMajor || "전공 미상",
      alsoAdmitted: also,
      waitlistedSchools: wl,
      rejectedSchools: rej,
      regions: [regRegion],
      offerCount: 1 + also.length,
      year: s.year || 2025,
      programTrack: "undergrad",
      admissionType: s.admissionType || "RD",
      status: "등록",
      gpa: s.specs?.gpa,
      testScore: s.specs?.testScore,
      scholarship: s.specs?.scholarship,
      review: rev.length > 200 ? `${rev.slice(0, 197)}...` : rev,
      verified: Boolean(s.verified),
      sourceLabel: s.subreddit || "archive",
      createdAt: s.createdAt,
    });
  };

  // Pick rich, flagship-prioritized & school-diverse featured records per region (6 per region so EVERY language/country sees its top 6 flagship schools!)
  const richSubs = subs.filter((s) => (s.review?.length || 0) >= 60);
  const pickFlagshipSubs = (
    predicate: (s: (typeof subs)[number], u?: UniversityProfile) => boolean,
    limit: number,
    maxPerSchool = 1
  ) => {
    const scored = richSubs
      .map((s) => ({ s, u: findU(s.registeredSlug) || findU(s.registeredUniversity) }))
      .filter(({ s, u }) => predicate(s, u))
      .sort((a, b) => {
        const yDiff = (b.u?.yieldRate || 0) - (a.u?.yieldRate || 0);
        if (Math.abs(yDiff) >= 3) return yDiff;
        const mDiff = (b.s.admittedUniversities?.length || 0) - (a.s.admittedUniversities?.length || 0);
        if (mDiff !== 0) return mDiff;
        return (b.s.year || 2024) - (a.s.year || 2024);
      });
    const out: (typeof subs)[number][] = [];
    const schoolCounts = new Map<string, number>();
    for (const { s, u } of scored) {
      if (out.length >= limit) break;
      const sk = u?.slug || s.registeredUniversity;
      const c = schoolCounts.get(sk) || 0;
      if (c >= maxPerSchool) continue;
      schoolCounts.set(sk, c + 1);
      out.push(s);
    }
    return out;
  };

  const krMulti = pickFlagshipSubs(
    (s, u) => (s.admittedUniversities?.length || 0) >= 2 && (u?.region === "KR" || /[가-힣]/.test(s.registeredUniversity)),
    6,
    1
  );
  const glMulti = pickFlagshipSubs(
    (s, u) => (s.admittedUniversities?.length || 0) >= 2 && u?.region === "US" && Boolean(s.specs?.gpa || s.specs?.testScore || s.specs?.scholarship),
    6,
    1
  );
  const snuMed = richSubs.filter((s) => s.id.startsWith("kr-snumed-")).slice(0, 3);
  const regional = richSubs.filter((s) => Boolean(s.registeredSlug && REGIONAL_KR_SLUGS.has(s.registeredSlug))).slice(0, 3);
  const multi4 = pickFlagshipSubs((s) => (s.admittedUniversities?.length || 0) >= 4, 4, 1);
  const scholar = pickFlagshipSubs((s) => Boolean(s.specs?.scholarship), 4, 1);
  const withRej = pickFlagshipSubs((s) => (s.rejectedUniversities?.length || 0) >= 1, 4, 1);
  const jpSubs = pickFlagshipSubs((_, u) => u?.region === "JP", 6, 1);
  const cnSubs = pickFlagshipSubs((_, u) => u?.region === "CN", 6, 1);
  const ukSubs = pickFlagshipSubs((_, u) => u?.region === "UK", 6, 1);
  const euSubs = pickFlagshipSubs((_, u) => u?.region === "EU", 6, 1);
  const inSubs = pickFlagshipSubs((_, u) => u?.region === "IN", 6, 1);
  const latamSubs = pickFlagshipSubs((_, u) => u?.region === "LATAM", 6, 1);
  const asiaSubs = pickFlagshipSubs((_, u) => u?.region === "ASIA", 6, 1);
  const meaSubs = pickFlagshipSubs((_, u) => u?.region === "MEA", 6, 1);

  const buckets = [krMulti, glMulti, snuMed, regional, multi4, scholar, withRej];
  for (let round = 0; round < 6; round++) {
    for (const b of buckets) {
      if (b[round]) pushSub(b[round]);
    }
  }
  for (const regBucket of [jpSubs, cnSubs, ukSubs, euSubs, inSubs, latamSubs, asiaSubs, meaSubs]) {
    for (const s of regBucket) pushSub(s);
  }

  // Guarantee every region has at least 6 featured cards (supplementing from rich admissions if a region had < 6 cross-admits)
  const regTargets: WorldRegion[] = ["JP", "CN", "UK", "EU", "IN", "LATAM", "ASIA", "MEA", "US", "KR"];
  for (const targetReg of regTargets) {
    let have = featured.filter((f) => f.registeredRegion === targetReg).length;
    if (have >= 6) continue;
    for (const a of adms) {
      if (have >= 6) break;
      if (seenIds.has(a.id)) continue;
      if ((a.review?.length || 0) < 60) continue;
      const u = findU(a.universitySlug) || findU(a.university) || findU(a.universityEn);
      if (!u || u.region !== targetReg) continue;
      seenIds.add(a.id);
      have++;
      const also = toBadges(a.alsoAdmitted, undefined, u.slug);
      featured.push({
        id: a.id,
        detailHref: `/admissions/${encodeURIComponent(a.id)}`,
        registeredUniversity: u.region === "KR" ? u.name.ko : u.name.en,
        registeredNameLocalized: u.name,
        registeredSlug: u.slug,
        registeredShort: u.shortName,
        registeredColor: u.color || "#18181B",
        registeredLogoUrl: u.logoUrl,
        registeredRegion: u.region,
        registeredCountry: u.country,
        registeredCountryCode: u.countryCode,
        major: a.major || "Undecided",
        alsoAdmitted: also,
        waitlistedSchools: toBadges(a.waitlistedSchools),
        rejectedSchools: toBadges(a.rejectedSchools),
        regions: [u.region],
        offerCount: a.status === "등록" || a.status === "합격" ? 1 + also.length : also.length,
        year: a.year || 2025,
        programTrack: "undergrad",
        admissionType: a.admissionType || "Regular",
        status: a.status,
        gpa: a.gpa?.unweighted || a.gpa?.weighted,
        testScore: [a.testScores?.type, a.testScores?.score].filter(Boolean).join(" ") || undefined,
        scholarship: a.scholarships?.[0],
        review: a.review && a.review.length > 220 ? `${a.review.slice(0, 217)}...` : a.review,
        verified: a.source === "verified",
        sourceLabel: a.source,
        createdAt: String(a.createdAt || ""),
      });
    }
  }

  // Also add high-spec rejection twists from all-admissions.json
  let twistAdded = 0;
  for (const a of adms) {
    if (twistAdded >= 4) break;
    if (seenIds.has(a.id)) continue;
    const hasRej = (a.rejectedSchools?.length || 0) >= 2 || a.status === "불합격";
    if (!hasRej || (a.review?.length || 0) < 95) continue;
    const gpaStr = a.gpa?.unweighted || a.gpa?.weighted || "";
    const testStr = [a.testScores?.type, a.testScores?.score].filter(Boolean).join(" ");
    if (!/3\.9|4\.0/.test(gpaStr) && !/15[2-9]\d|1600|\b3[456]\b/.test(testStr)) continue;
    const u = findU(a.universitySlug) || findU(a.university) || findU(a.universityEn);
    const regRegion: WorldRegion = u?.region || (/[가-힣]/.test(a.university) ? "KR" : "US");
    const also = toBadges(a.alsoAdmitted, undefined, u?.slug || a.university);
    const wl = toBadges(a.waitlistedSchools);
    const rej = toBadges(a.rejectedSchools);
    seenIds.add(a.id);
    twistAdded++;
    featured.push({
      id: a.id,
      detailHref: `/admissions/${encodeURIComponent(a.id)}`,
      registeredUniversity: u ? (u.region === "KR" ? u.name.ko : u.name.en) : a.universityEn || a.university,
      registeredNameLocalized: u?.name,
      registeredSlug: u?.slug || a.universitySlug,
      registeredShort: u?.shortName || a.university.slice(0, 8),
      registeredColor: u?.color || "#18181B",
      registeredLogoUrl: u?.logoUrl,
      registeredRegion: regRegion,
      registeredCountry: u?.country || "United States",
      registeredCountryCode: u?.countryCode || "US",
      major: a.major || "Undecided",
      alsoAdmitted: also,
      waitlistedSchools: wl,
      rejectedSchools: rej,
      regions: [regRegion],
      offerCount: a.status === "등록" || a.status === "합격" ? 1 + also.length : also.length,
      year: a.year || 2025,
      programTrack: "undergrad",
      admissionType: a.admissionType || "RD",
      status: a.status,
      gpa: gpaStr || undefined,
      testScore: testStr || undefined,
      review: a.review && a.review.length > 420 ? `${a.review.slice(0, 417)}...` : a.review,
      verified: a.source === "verified",
      sourceLabel: a.source,
      createdAt: String(a.createdAt || ""),
    });
  }

  let multiOfferCount = subs.filter((s) => (s.admittedUniversities?.length || 0) >= 2).length;
  for (const a of adms) {
    if ((a.alsoAdmitted?.length || 0) >= 1) multiOfferCount++;
  }

  // Pick a compact regional set of top YouTube campus/admissions videos (~24 items, < 3 KB)
  const featuredVideos: HomeFeaturedVideo[] = [];
  let totalVideoCount = 0;
  let videoSchoolCount = 0;
  const perRegVidCount = new Map<string, number>();
  const sortedUnisForVid = [...allUnis].sort((a, b) => (b.yieldRate || 0) - (a.yieldRate || 0));
  for (const u of sortedUnisForVid) {
    const vids = (u.youtube || []).filter((v) => Boolean(v.youtubeId));
    if (vids.length === 0) continue;
    videoSchoolCount++;
    totalVideoCount += vids.length;
    const regKey = u.region === "CA" ? "US" : u.region === "AU" ? "ASIA" : u.region;
    const currentRegCount = perRegVidCount.get(regKey) || 0;
    if (currentRegCount >= 4) continue;
    const v = vids[0];
    featuredVideos.push({
      id: v.id,
      youtubeId: v.youtubeId!,
      title: v.title,
      channel: v.channel,
      views: v.views,
      duration: v.duration,
      tag: v.tag,
      univSlug: u.slug,
      univShort: u.shortName,
      univName: u.name,
      univRegion: u.region,
      univCountryCode: u.countryCode,
      univColor: u.color,
      univLogoUrl: u.logoUrl,
    });
    perRegVidCount.set(regKey, currentRegCount + 1);
  }

  const value: HomeSsrSnapshot = {
    comparisons,
    universities,
    featuredRecords: featured,
    featuredVideos,
    totalVideoCount,
    videoSchoolCount,
    totalRawCount: adms.length,
    multiOfferCount,
  };
  cachedSnapshot = { key, value };
  return value;
}

export interface VsHubSsrSnapshot {
  comparisons: ComputedComparison[];
  universities: PickerUniversity[];
  totalCrossAdmitCount: number;
  totalRawCount: number;
}

export function buildVsHubSnapshot(): VsHubSsrSnapshot {
  const base = buildHomeSsrSnapshot();
  const allComparisons = buildAllComparisons(false);
  const subs = getCrossAdmitSubmissions();

  // Combine diverse non-elite mid-tier/regional matchups (n >= 8) with top overall comparisons for rich /vs variety
  const picked: ComputedComparison[] = [];
  const seen = new Set<string>();
  const add = (c: ComputedComparison) => {
    if (seen.has(c.id)) return;
    seen.add(c.id);
    picked.push({
      ...c,
      reasonsLeft: [],
      reasonsRight: [],
      subBreakdown: [],
    });
  };
  for (const c of base.comparisons) add(c);
  let extraMid = 0;
  for (const c of allComparisons) {
    if (extraMid >= 120) break;
    if (seen.has(c.id) || c.totalAdmitted < 8) continue;
    if (!c.isCurated && (c.percentage1 === 100 || c.percentage2 === 100)) continue;
    if (c.slug1 && c.slug2 && !ULTRA_ELITE_SLUGS.has(c.slug1) && !ULTRA_ELITE_SLUGS.has(c.slug2)) {
      add(c);
      extraMid++;
    }
  }
  for (const c of allComparisons.slice(0, 80)) {
    add(c);
  }

  return {
    comparisons: picked,
    universities: base.universities,
    totalCrossAdmitCount: subs.length,
    totalRawCount: base.totalRawCount,
  };
}
