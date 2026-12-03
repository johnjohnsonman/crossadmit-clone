import { MetadataRoute } from "next";
import {
  getUniversities,
  getCuratedMatchups,
  buildAllComparisons,
} from "@/lib/dataStore";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://crossadmit.com";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/en`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/map`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${baseUrl}/study-in-korea`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/lounge`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/crossadmit`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/crossadmit/register`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/verify`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/card`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/raw`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/admissions`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
  ];

  const universities = getUniversities();
  const uniRoutes: MetadataRoute.Sitemap = universities.map((u) => ({
    url: `${baseUrl}/univ/${u.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const matchRoutes: MetadataRoute.Sitemap = getCuratedMatchups().map((m) => ({
    url: `${baseUrl}/crossadmit/${m.id}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  // Build top real /vs/[slug1]-vs-[slug2] SEO pair pages (up to 300 high-value pairs)
  const seenPairs = new Set<string>();
  const vsPairs: Array<{ slug1: string; slug2: string; priority: number }> = [];

  const addPair = (a?: string, b?: string, priority = 0.78) => {
    if (!a || !b || a === b) return;
    const key = [a, b].sort().join("__");
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    vsPairs.push({ slug1: a, slug2: b, priority });
  };

  // 1. All comparisons with real/curated cross-admit records sorted by sample size
  const comparisons = buildAllComparisons(false)
    .filter((c) => c.slug1 && c.slug2 && c.slug1 !== c.slug2)
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted);

  for (const c of comparisons) {
    addPair(c.slug1, c.slug2, c.isCurated ? 0.9 : 0.82);
    if (vsPairs.length >= 260) break;
  }

  // 2. High-intent regional & Study in Korea marquee pairs
  const marqueePairs: Array<[string, string]> = [
    ["snu", "yonsei"],
    ["snu", "korea"],
    ["yonsei", "korea"],
    ["snu", "kaist"],
    ["kaist", "postech"],
    ["skku", "hanyang"],
    ["sogang", "skku"],
    ["cau", "khu"],
    ["harvard", "stanford"],
    ["harvard", "mit"],
    ["mit", "stanford"],
    ["harvard", "yale"],
    ["harvard", "princeton"],
    ["stanford", "uc-berkeley"],
    ["uc-berkeley", "ucla"],
    ["columbia", "upenn"],
    ["oxford", "cambridge"],
    ["imperial", "ucl"],
    ["todai", "kyodai"],
    ["tsinghua", "peking"],
    ["nus", "ntu"],
    ["utoronto", "waterloo"],
    ["eth-zurich", "epfl"],
    ["unimelb", "usyd"],
  ];

  const validSlugs = new Set(universities.map((u) => u.slug));
  for (const [a, b] of marqueePairs) {
    if (validSlugs.has(a) && validSlugs.has(b)) {
      addPair(a, b, 0.88);
    }
  }

  const vsRoutes: MetadataRoute.Sitemap = vsPairs.slice(0, 300).map((p) => ({
    url: `${baseUrl}/vs/${p.slug1}-vs-${p.slug2}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: p.priority,
  }));

  return [...staticRoutes, ...matchRoutes, ...uniRoutes, ...vsRoutes];
}
