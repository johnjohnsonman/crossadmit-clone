import { MetadataRoute } from "next";
import {
  getUniversities,
  getCuratedMatchups,
  buildAllComparisons,
  getTrackGroupConfigs,
  getAdmissionRecords,
} from "@/lib/dataStore";
import { GUIDE_ARTICLES } from "@/lib/guidesData";
import { SEED_DECISION_POLLS } from "@/lib/decisionPolls";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.crossadmit.com";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/poll`, lastModified: now, changeFrequency: "daily", priority: 0.98 },
    { url: `${baseUrl}/vs`, lastModified: now, changeFrequency: "daily", priority: 0.98 },
    { url: `${baseUrl}/match`, lastModified: now, changeFrequency: "daily", priority: 0.97 },
    { url: `${baseUrl}/rankings`, lastModified: now, changeFrequency: "daily", priority: 0.96 },
    { url: `${baseUrl}/en`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/raw`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/tier`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/map`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${baseUrl}/lounge`, lastModified: now, changeFrequency: "daily", priority: 0.92 },
    { url: `${baseUrl}/videos`, lastModified: now, changeFrequency: "daily", priority: 0.93 },
    { url: `${baseUrl}/youtube`, lastModified: now, changeFrequency: "daily", priority: 0.94 },
    { url: `${baseUrl}/study-in-korea`, lastModified: now, changeFrequency: "daily", priority: 0.92 },
    { url: `${baseUrl}/study-in-korea?lang=zh`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/study-in-korea?lang=ja`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/study-in-korea?lang=vi`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/guides`, lastModified: now, changeFrequency: "daily", priority: 0.94 },
    { url: `${baseUrl}/store`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/premium`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${baseUrl}/partners`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${baseUrl}/crossadmit`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/crossadmit/register`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/admissions`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${baseUrl}/verify`, lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/llms.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/llms-full.txt`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    // Regional discovery hubs for global search & GEO
    { url: `${baseUrl}/en?region=US`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/en?region=UK`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/en?region=IN`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/en?region=LATAM`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/en?region=MEA`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/en?region=ASIA`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/en?region=EU`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/?region=JP`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
    { url: `${baseUrl}/?region=CN`, lastModified: now, changeFrequency: "daily", priority: 0.88 },
  ];

  const universities = getUniversities();
  const validSlugs = new Set([
    ...universities.map((u) => u.slug),
    ...getTrackGroupConfigs().map((t) => t.slug),
  ]);

  // All 410+ global university lounges
  const uniRoutes: MetadataRoute.Sitemap = universities.map((u) => ({
    url: `${baseUrl}/univ/${u.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: u.yieldRate >= 70 ? 0.85 : 0.78,
  }));

  const matchRoutes: MetadataRoute.Sitemap = getCuratedMatchups().map((m) => ({
    url: `${baseUrl}/crossadmit/${m.id}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  // Build 1,200+ high-intent global /vs/[slug1]-vs-[slug2] Programmatic SEO pages
  const seenPairs = new Set<string>();
  const vsPairs: Array<{ slug1: string; slug2: string; priority: number }> = [];

  const addPair = (a?: string, b?: string, priority = 0.78) => {
    if (!a || !b || a === b) return;
    if (!validSlugs.has(a) || !validSlugs.has(b)) return;
    const key = [a, b].sort().join("__");
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    vsPairs.push({ slug1: a, slug2: b, priority });
  };

  // 1. Real data-backed comparisons sorted by sample size
  const comparisons = buildAllComparisons(false)
    .filter((c) => c.slug1 && c.slug2 && c.slug1 !== c.slug2)
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted);

  for (const c of comparisons) {
    addPair(c.slug1, c.slug2, c.isCurated ? 0.92 : 0.84);
    if (vsPairs.length >= 2600) break;
  }

  // 2. High-search-volume global marquee pairs across all 12 regions
  const marqueePairs: Array<[string, string]> = [
    // KR SKY / Medical / STEM / Top tiers
    ["med", "snu"],
    ["dent", "snu"],
    ["pharm", "snu"],
    ["oriental", "snu"],
    ["snu", "yonsei"],
    ["snu", "korea"],
    ["yonsei", "korea"],
    ["snu", "kaist"],
    ["kaist", "postech"],
    ["skku", "hanyang"],
    ["sogang", "skku"],
    ["sogang", "hanyang"],
    ["cau", "khu"],
    ["hufs", "uos"],
    // US Ivy / Top 30 / UCs / LACs
    ["harvard", "stanford"],
    ["harvard", "mit"],
    ["mit", "stanford"],
    ["harvard", "yale"],
    ["harvard", "princeton"],
    ["yale", "princeton"],
    ["stanford", "uc-berkeley"],
    ["uc-berkeley", "ucla"],
    ["ucla", "usc"],
    ["columbia", "upenn"],
    ["upenn", "nyu"],
    ["duke", "northwestern"],
    ["cmu", "mit"],
    ["cmu", "uc-berkeley"],
    ["gatech", "uiuc"],
    ["umich", "ut-austin"],
    ["vanderbilt", "washu"],
    ["vanderbilt", "duke"],
    ["emory", "georgetown"],
    ["uci", "ucsd"],
    ["ucsb", "uc-davis"],
    ["williams", "amherst"],
    ["pomona", "swarthmore"],
    // UK Russell Group
    ["oxford", "cambridge"],
    ["imperial", "ucl"],
    ["lse", "ucl"],
    ["lse", "oxford"],
    ["kcl", "ucl"],
    ["edinburgh", "manchester"],
    ["warwick", "bath"],
    ["durham", "st-andrews"],
    // Continental Europe
    ["eth-zurich", "epfl"],
    ["eth-zurich", "tum"],
    ["tu-delft", "eth-zurich"],
    ["tum", "rwth-aachen"],
    ["lmu-munich", "heidelberg"],
    ["hec-paris", "insead"],
    ["bocconi", "hec-paris"],
    ["uva-nl", "erasmus"],
    ["kth", "aalto"],
    ["ku-leuven", "tu-delft"],
    ["sorbonne", "sciences-po"],
    // India (IIT / IISc / BITS / NIT / IIM)
    ["iit-bombay", "iit-delhi"],
    ["iit-bombay", "iit-madras"],
    ["iit-delhi", "iit-kanpur"],
    ["iit-madras", "iit-kharagpur"],
    ["iit-bombay", "iisc"],
    ["iit-roorkee", "bits-pilani"],
    ["bits-pilani", "iiit-hyderabad"],
    ["nit-trichy", "nit-surathkal"],
    ["iim-ahmedabad", "iim-bangalore"],
    // Japan
    ["utokyo", "kyoto"],
    ["waseda", "keio"],
    ["osaka", "tohoku"],
    ["nagoya", "kyushu"],
    ["sophia", "icu-jp"],
    ["doshisha", "ritsumeikan"],
    // China
    ["tsinghua", "peking"],
    ["fudan", "sjtu"],
    ["zju", "ustc"],
    ["nanjing", "wuhan"],
    // SEA / HK / TW
    ["nus", "ntu-sg"],
    ["hku", "hkust"],
    ["hku", "cuhk"],
    ["ntu-tw", "nthu-tw"],
    ["um-my", "chula"],
    // Canada & Australia / NZ
    ["utoronto", "waterloo"],
    ["utoronto", "ubc"],
    ["ubc", "mcgill"],
    ["mcmaster", "queens-ca"],
    ["unimelb", "usyd"],
    ["usyd", "unsw"],
    ["unimelb", "monash"],
    ["anu", "uq"],
    // Latin America
    ["usp", "unicamp"],
    ["usp", "fgv"],
    ["usp", "unam"],
    ["unam", "tec-monterrey"],
    ["itam", "unam"],
    ["uc-chile", "uchile"],
    ["uba", "utdt"],
    ["uba", "usp"],
    ["uniandes", "unal"],
    // Middle East & Africa
    ["koc", "metu"],
    ["nyu-abudhabi", "khalifa"],
    ["kaust", "kfupm"],
    ["kfupm", "ksu-sa"],
    ["technion", "tel-aviv"],
    ["kaust", "nyu-abudhabi"],
    ["uct", "wits"],
    // Korea Regional, Arts & Special Rivals
    ["seoularts", "dima"],
    ["chungkang", "kaywon"],
    ["khu-global-campus", "hufs"],
    ["inhatc", "dongyang"],
    ["nonghyup-u", "uos"],
    ["pnu", "knu"],
    // India Extra
    ["delhi-univ", "ashoka"],
  ];

  for (const [a, b] of marqueePairs) {
    addPair(a, b, 0.88);
  }

  // 3. Auto-generate regional peer comparisons across ALL 12 regions (top 40 per region paired with nearest yield peers)
  const byRegion = new Map<string, typeof universities>();
  for (const u of universities) {
    const arr = byRegion.get(u.region) || [];
    arr.push(u);
    byRegion.set(u.region, arr);
  }
  for (const [, list] of byRegion.entries()) {
    const sorted = [...list].sort((a, b) => b.yieldRate - a.yieldRate).slice(0, 42);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < Math.min(sorted.length, i + 7); j++) {
        addPair(sorted[i].slug, sorted[j].slug, 0.76);
      }
    }
  }

  // 4. Cross-continental high-search-volume pairs (Global Top 35 vs Global Top 35)
  const globalTop = [...universities]
    .sort((a, b) => b.yieldRate - a.yieldRate)
    .slice(0, 35);
  for (let i = 0; i < globalTop.length; i++) {
    for (let j = i + 1; j < Math.min(globalTop.length, i + 10); j++) {
      addPair(globalTop[i].slug, globalTop[j].slug, 0.8);
    }
  }

  const vsRoutes: MetadataRoute.Sitemap = vsPairs.slice(0, 3800).map((p) => ({
    url: `${baseUrl}/vs/${p.slug1}-vs-${p.slug2}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: p.priority,
  }));

  // 5. All verified admissions/waitlist/rejection profiles (/admissions/[id]) for high-intent long-tail SEO
  const admissionRoutes: MetadataRoute.Sitemap = getAdmissionRecords()
    .slice(0, 15000)
    .map((r) => {
      const hasSpecs = Boolean(r.gpa?.unweighted || r.gpa?.weighted || r.testScores?.score);
      const hasLongReview = (r.review?.length || 0) >= 200;
      const isRich =
        hasSpecs ||
        hasLongReview ||
        (r.alsoAdmitted?.length || 0) > 0 ||
        (r.rejectedSchools?.length || 0) > 0;
      return {
        url: `${baseUrl}/admissions/${encodeURIComponent(r.id)}`,
        lastModified: now,
        changeFrequency: "monthly" as const,
        priority: isRich ? 0.76 : 0.66,
      };
    });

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

  return [...staticRoutes, ...pollRoutes, ...guideRoutes, ...matchRoutes, ...uniRoutes, ...vsRoutes, ...admissionRoutes];
}
