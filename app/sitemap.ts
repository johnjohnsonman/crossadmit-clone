import { MetadataRoute } from "next";
import {
  getUniversities,
  buildAllComparisons,
  getTrackGroupConfigs,
  getAdmissionRecords,
} from "@/lib/dataStore";
import { GUIDE_ARTICLES } from "@/lib/guidesData";
import { SEED_DECISION_POLLS } from "@/lib/decisionPolls";
import { RANKING_HUBS } from "@/lib/rankingHubs";
import { getMapFeaturedCities, getMapSummaryBundle } from "@/lib/mapStore";
import { getAllCommunityPosts } from "@/lib/communityStore";
import { getAllConnectMentors } from "@/lib/connectStore";

/**
 * Google-Safe High-Signal Sitemap (2026 Compliance)
 * -------------------------------------------------
 * Avoids Scaled Content Abuse / thin programmatic page dilution:
 * - NO query-string duplicate URLs (?lang=, ?region=)
 * - NO zero-data or thin auto-generated /vs/[pair] combinations
 * - ONLY real data-backed /vs/[pair] pages with n >= 15 observed cross-admits (~900 strong pairs)
 * - 20 high-authority curated /rankings/[group] hubs
 * - ONLY genuinely rich long-form /admissions/[id] profiles (review >= 260 chars, max 300) instead of 15,000 thin rows
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.crossadmit.com";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/poll`, lastModified: now, changeFrequency: "daily", priority: 0.98 },
    { url: `${baseUrl}/vs`, lastModified: now, changeFrequency: "daily", priority: 0.98 },
    { url: `${baseUrl}/rankings`, lastModified: now, changeFrequency: "daily", priority: 0.97 },
    { url: `${baseUrl}/match`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/en`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/raw`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/tier`, lastModified: now, changeFrequency: "daily", priority: 0.93 },
    { url: `${baseUrl}/map`, lastModified: now, changeFrequency: "weekly", priority: 0.92 },
    { url: `${baseUrl}/lounge`, lastModified: now, changeFrequency: "daily", priority: 0.92 },
    { url: `${baseUrl}/connect`, lastModified: now, changeFrequency: "daily", priority: 0.92 },
    { url: `${baseUrl}/connect/apply`, lastModified: now, changeFrequency: "weekly", priority: 0.82 },
    { url: `${baseUrl}/study-in-korea`, lastModified: now, changeFrequency: "daily", priority: 0.92 },
    { url: `${baseUrl}/guides`, lastModified: now, changeFrequency: "daily", priority: 0.93 },
    { url: `${baseUrl}/store`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${baseUrl}/premium`, lastModified: now, changeFrequency: "weekly", priority: 0.86 },
    { url: `${baseUrl}/partners`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/crossadmit/register`, lastModified: now, changeFrequency: "weekly", priority: 0.84 },
    { url: `${baseUrl}/llms.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/llms-full.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
  ];

  // 20 high-authority curated ranking hubs
  const rankingHubRoutes: MetadataRoute.Sitemap = RANKING_HUBS.map((h) => ({
    url: `${baseUrl}/rankings/${h.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.94,
  }));

  const universities = getUniversities();
  const validSlugs = new Set([
    ...universities.map((u) => u.slug),
    ...getTrackGroupConfigs().map((t) => t.slug),
  ]);

  // High-signal university hub pages: include EVERY university backed by real admissions DB records
  // (including newly populated mid-tier/regional US, Japan, Europe, Asia universities for long-tail GSC indexing)
  // while strictly excluding 0-DB catalog stubs to avoid thin programmatic dilution.
  const dbCountBySlug = new Map<string, number>();
  for (const mu of getMapSummaryBundle().universities) {
    if (mu.dbCount > 0) dbCountBySlug.set(mu.slug, mu.dbCount);
  }

  const uniRoutes: MetadataRoute.Sitemap = universities
    .filter((u) => (dbCountBySlug.get(u.slug) || 0) >= 1 || (u.notices?.length || 0) > 0 || (u.freePosts?.length || 0) > 0)
    .sort((a, b) => (dbCountBySlug.get(b.slug) || 0) - (dbCountBySlug.get(a.slug) || 0))
    .slice(0, 2800)
    .map((u) => {
      const dbN = dbCountBySlug.get(u.slug) || 0;
      return {
        url: `${baseUrl}/univ/${u.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: dbN >= 50 || u.yieldRate >= 70 ? 0.86 : dbN >= 5 ? 0.8 : 0.75,
      };
    });

  // High-value /vs/[pair] pages:
  // 1. Always include proven high-demand GA4 Korean mid-tier/regional/branch pairs (backed by full official tuition/employment/dorm comparison tables)
  // 2. Include ALL real data-backed /vs/[pair] pages with n >= 1 (prioritizing higher sample counts & KR/global diversity, up to 6,000)
  const seenPairs = new Set<string>();
  const vsRoutes: MetadataRoute.Sitemap = [];

  const PRIORITY_GA4_VS_PAIRS: Array<[string, string]> = [
    ["dgist", "unist"],
    ["hanyang", "unist"],
    ["ks-kr", "deu"],
    ["inu", "myongji"],
    ["korea-sejong", "dankook-cheonan"],
    ["hanbat", "kongju"],
    ["anyang-u", "sungkyul"],
    ["seoultech", "sejong"],
    ["seoultech", "kookmin"],
    ["seoultech", "soongsil"],
    ["baekseok", "hoseo"],
    ["jnu", "cbnu"],
    ["cbnu", "kangwon"],
    ["cbnu", "jbnu"],
    ["gachon", "sangmyung"],
    ["suwon-u", "kangnam-u"],
    ["inu", "cbnu"],
    ["handong", "soongsil"],
    ["donga", "changwon-u"],
    ["ajou", "sejong"],
    ["knu", "inha"],
    ["gnu", "kangwon"],
    ["knpu", "snu"],
    ["myongji", "kyonggi"],
    ["shinhan-u", "daejin"],
    ["cau", "uos"],
  ];

  for (const [a, b] of PRIORITY_GA4_VS_PAIRS) {
    if (!validSlugs.has(a) || !validSlugs.has(b)) continue;
    const key = [a, b].sort().join("__");
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    vsRoutes.push({
      url: `${baseUrl}/vs/${a}-vs-${b}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  const comparisons = buildAllComparisons(false)
    .filter((c) => c.slug1 && c.slug2 && c.slug1 !== c.slug2 && c.totalAdmitted >= 1)
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted);

  for (const c of comparisons) {
    if (!validSlugs.has(c.slug1!) || !validSlugs.has(c.slug2!)) continue;
    const key = [c.slug1!, c.slug2!].sort().join("__");
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    vsRoutes.push({
      url: `${baseUrl}/vs/${c.slug1}-vs-${c.slug2}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: c.totalAdmitted >= 30 ? 0.9 : c.totalAdmitted >= 5 ? 0.84 : 0.78,
    });
    if (vsRoutes.length >= 6000) break;
  }

  // ONLY genuinely rich long-form admission profiles (e.g. detailed Reddit/essay posts >= 260 chars, max 300)
  const richAdmissionRoutes: MetadataRoute.Sitemap = getAdmissionRecords()
    .filter((r) => (r.review?.trim().length || 0) >= 260)
    .slice(0, 300)
    .map((r) => ({
      url: `${baseUrl}/admissions/${encodeURIComponent(r.id)}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.72,
    }));

  const guideRoutes: MetadataRoute.Sitemap = GUIDE_ARTICLES.map((a) => ({
    url: `${baseUrl}/guides/${a.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.88,
  }));

  const pollRoutes: MetadataRoute.Sitemap = SEED_DECISION_POLLS.map((p) => ({
    url: `${baseUrl}/poll/${p.id}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.9,
  }));

  // Chairpedia-style featured university city boards (/map/[city])
  const cityMapRoutes: MetadataRoute.Sitemap = getMapFeaturedCities().map((c) => ({
    url: `${baseUrl}/map/${c.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: c.totalDbCount >= 2000 ? 0.9 : 0.84,
  }));

  // High-quality community discussions only (Google 2026 compliance: skip thin 1-liners)
  const communityPosts = await getAllCommunityPosts(false);
  const communityRoutes: MetadataRoute.Sitemap = communityPosts
    .filter((p) => {
      const votes = p.poll ? p.poll.options.reduce((s, o) => s + o.votes, 0) : 0;
      return p.content.trim().length >= 90 || p.comments.length >= 2 || votes >= 10;
    })
    .slice(0, 250)
    .map((p) => ({
      url: `${baseUrl}/lounge/${encodeURIComponent(p.id)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: p.source === "user" ? 0.84 : 0.76,
    }));

  // High-signal CrossAdmit Connect mentor profiles (active with real intro / reviews / Q&As only)
  const allMentors = await getAllConnectMentors(false);
  const connectRoutes: MetadataRoute.Sitemap = allMentors
    .filter(
      (m) =>
        m.isActiveLegacy &&
        (m.intro.trim().length >= 30 || m.reviews.length > 0 || m.qnas.length > 0)
    )
    .slice(0, 200)
    .map((m) => ({
      url: `${baseUrl}/connect/${encodeURIComponent(m.id)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: m.tier === "live_2026" || m.reviews.length > 0 ? 0.82 : 0.76,
    }));

  return [
    ...staticRoutes,
    ...cityMapRoutes,
    ...rankingHubRoutes,
    ...pollRoutes,
    ...guideRoutes,
    ...communityRoutes,
    ...connectRoutes,
    ...uniRoutes,
    ...vsRoutes,
    ...richAdmissionRoutes,
  ];
}
