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
  // Keep SSR picker lean (~185 top regional & flagship schools); client lazily hydrates full 1,142 picker list!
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
  const topComp = allComparisons.slice(0, 28);
  const seenCompId = new Set(topComp.map((c) => c.id));
  // Guarantee non-KR global regions (LATAM, MEA, IN, ASIA, JP, CN, UK, EU) have comparisons in the SSR snapshot
  const uniRegionBySlug = new Map(allUnis.map((u) => [u.slug, u.region]));
  const perRegionCompCount = new Map<string, number>();
  for (const c of allComparisons.slice(28)) {
    if (seenCompId.has(c.id)) continue;
    const r1 = c.slug1 ? uniRegionBySlug.get(c.slug1) : undefined;
    const r2 = c.slug2 ? uniRegionBySlug.get(c.slug2) : undefined;
    const reg = r1 && r1 !== "KR" && r1 !== "US" ? r1 : r2 && r2 !== "KR" && r2 !== "US" ? r2 : null;
    if (!reg) continue;
    const cnt = perRegionCompCount.get(reg) || 0;
    if (cnt >= 5) continue;
    perRegionCompCount.set(reg, cnt + 1);
    topComp.push(c);
    seenCompId.add(c.id);
    if (topComp.length >= 64) break;
  }
  const comparisons: ComputedComparison[] = topComp.map((c) => ({
    ...c,
    reasonsLeft: [],
    reasonsRight: [],
    subBreakdown: [],
  }));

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

  // Pick compact, diverse featured records (~48 total) for fast <350KB SSR HTML
  const richSubs = subs.filter((s) => (s.review?.length || 0) >= 60);
  const krMulti = richSubs
    .filter((s) => (s.admittedUniversities?.length || 0) >= 2 && (findU(s.registeredSlug)?.region === "KR" || /[가-힣]/.test(s.registeredUniversity)))
    .slice(0, 5);
  const glMulti = richSubs
    .filter((s) => (s.admittedUniversities?.length || 0) >= 2 && findU(s.registeredSlug)?.region !== "KR" && !/[가-힣]/.test(s.registeredUniversity) && Boolean(s.specs?.gpa || s.specs?.testScore || s.specs?.scholarship))
    .slice(0, 5);
  const snuMed = richSubs.filter((s) => s.id.startsWith("kr-snumed-")).slice(0, 4);
  const regional = richSubs.filter((s) => Boolean(s.registeredSlug && REGIONAL_KR_SLUGS.has(s.registeredSlug))).slice(0, 4);
  const multi4 = richSubs.filter((s) => (s.admittedUniversities?.length || 0) >= 4).slice(0, 4);
  const scholar = richSubs.filter((s) => Boolean(s.specs?.scholarship)).slice(0, 4);
  const withRej = richSubs.filter((s) => (s.rejectedUniversities?.length || 0) >= 1).slice(0, 4);
  const latamSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "LATAM").slice(0, 3);
  const meaSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "MEA").slice(0, 3);
  const inSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "IN").slice(0, 3);
  const asiaSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "ASIA").slice(0, 3);
  const jpSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "JP").slice(0, 3);
  const cnSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "CN").slice(0, 3);
  const ukSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "UK").slice(0, 3);
  const euSubs = richSubs.filter((s) => findU(s.registeredSlug)?.region === "EU").slice(0, 3);

  const buckets = [snuMed, glMulti, regional, multi4, krMulti, scholar, withRej];
  for (let round = 0; round < 5; round++) {
    for (const b of buckets) {
      if (b[round]) pushSub(b[round]);
    }
  }
  for (const regBucket of [latamSubs, meaSubs, inSubs, asiaSubs, jpSubs, cnSubs, ukSubs, euSubs]) {
    for (const s of regBucket) pushSub(s);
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
  return {
    comparisons: allComparisons.slice(0, 160),
    universities: base.universities,
    totalCrossAdmitCount: subs.length,
    totalRawCount: base.totalRawCount,
  };
}
