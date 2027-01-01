import zlib from "zlib";
import { NextResponse } from "next/server";
import {
  getUniversities,
  getCrossAdmitSubmissions,
  getAdmissionRecords,
} from "@/lib/dataStore";
import { US_NEWS_RANKINGS } from "@/lib/usNewsRankings";
import {
  recordEloMatch,
  finalizeEloCrossAdmitScore,
  type EloAccumulator,
} from "@/lib/crossAdmitScore";
import type { WorldRegion } from "@/lib/types";

export interface RankedUniversityRow {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  region: WorldRegion;
  country: string;
  countryCode: string;
  city: string;
  color: string;
  type?: "국립" | "사립" | "해외" | "통합";
  hasMedical?: boolean;
  englishTrack?: boolean;
  gksAvailable?: boolean;
  tuitionSummary?: string;
  coverGradient?: string;
  worldcupTags?: string[];
  logoUrl?: string;
  coverPhotoUrl?: string;
  yieldRate: number;
  caWins: number;
  caLosses: number;
  caTotal: number;
  caWinRate: number | null;
  admissionsCount: number;
  preferenceScore: number;
  usNewsGlobalRank?: number | null;
  usNewsNationalRank?: number | null;
  usNewsNationalType?: "National" | "LAC" | null;
  countryRank?: number;
  countryTotal?: number;
  officialStats?: {
    year?: number;
    competitionRate?: number;
    acceptanceRate?: number;
    officialYieldRate?: number;
    totalStudents?: number;
    source?: string;
  };
  topRival?: {
    slug: string;
    nameEn: string;
    nameKo: string;
    region: WorldRegion;
    total: number;
    winPct: number;
  };
}

const STEM_RE =
  /tech|science|engineer|polytech|kaist|postech|gist|dgist|unist|mit|caltech|cmu|carnegie|eth|epfl|iit|tsinghua|ustc|waterloo|georgia tech|purdue|delft|rwth|tum|munich|imperial|tokyo tech|titech|kth|kaust|kfupm|nanyang|ntu|uc berkeley|stanford|cornell|michigan|uiuc|illinois|공과|과학기술|이공|공대/i;
const BUSINESS_RE =
  /business|econ|commerce|finance|management|wharton|stern|lse|hec|bocconi|essec|esade|ie |insead|rotman|ivey|hkust|smu|st\. gallen|mannheim|hitotsubashi|keio|waseda|harvard|stanford|upenn|pennsylvania|columbia|uchicago|nyu|michigan|berkeley|yonsei|korea|snu|skku|sogang|경영|경제|상경|금융/i;
const VALUE_RE =
  /national|state|public|federal|autónoma|autonoma|unam|usp|unicamp|eth|epfl|tum|rwth|lmu|heidelberg|sorbonne|polytechnique|kaist|postech|gist|dgist|unist|snu|utokyo|kyoto|osaka|tohoku|peking|tsinghua|iit|국립|시립|과기원/i;
const ARTS_RE =
  /art|arts|music|design|film|theater|theatre|conservatory|juilliard|risd|parsons|berklee|rca|ual|goldsmiths|karts|seoularts|hongik|kaywon|dima|geidai|tama|musashino|예술|미술|음악|디자인|연극|영화/i;

function computeWorldCupTags(u: ReturnType<typeof getUniversities>[number]): string[] {
  const tags: string[] = [];
  const hay = `${u.slug} ${u.name.en} ${u.name.ko} ${u.shortName} ${u.description?.en || ""} ${u.description?.ko || ""}`;
  if (u.coverPhotoUrl) tags.push("campus");
  if (u.hasMedical) tags.push("medical");
  if (STEM_RE.test(hay)) tags.push("stem");
  if (BUSINESS_RE.test(hay)) tags.push("business");
  if (
    u.type === "국립" ||
    u.studyInKorea?.gksAvailable ||
    ["DE", "FR", "NO", "FI", "SE", "AT", "CH", "BR", "MX", "AR", "IN"].includes(u.countryCode) ||
    VALUE_RE.test(hay)
  ) {
    tags.push("value");
  }
  if (
    (u.officialStats?.acceptanceRate != null && u.officialStats.acceptanceRate <= 18) ||
    (u.officialStats?.competitionRate != null && u.officialStats.competitionRate >= 12) ||
    u.yieldRate >= 68
  ) {
    tags.push("elite");
  }
  if (u.region === "KR" && (u.studyInKorea?.englishTrack || u.studyInKorea?.gksAvailable)) {
    tags.push("studykr");
  }
  if (ARTS_RE.test(hay)) tags.push("arts");
  return tags;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const region = (searchParams.get("region") || "ALL").toUpperCase();
    const sort = (searchParams.get("sort") || "preference").toLowerCase();
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const universities = getUniversities();
    const subs = getCrossAdmitSubmissions();
    const admissions = getAdmissionRecords();

    const uniBySlug = new Map(universities.map((u) => [u.slug, u]));
    const uniByName = new Map<string, string>();
    for (const u of universities) {
      uniByName.set(u.name.ko.toLowerCase(), u.slug);
      uniByName.set(u.name.en.toLowerCase(), u.slug);
      uniByName.set(u.shortName.toLowerCase(), u.slug);
    }

    const resolveSlug = (slug?: string, name?: string): string | null => {
      if (slug && uniBySlug.has(slug)) return slug;
      if (name) {
        const s = uniByName.get(name.trim().toLowerCase());
        if (s) return s;
      }
      return null;
    };

    const winsMap = new Map<string, number>();
    const lossesMap = new Map<string, number>();
    const eloMap = new Map<string, EloAccumulator>();
    const rivalMap = new Map<string, Map<string, { wins: number; total: number }>>();

    for (const s of subs) {
      const regSlug = resolveSlug(s.registeredSlug, s.registeredUniversity);
      if (!regSlug) continue;
      const regUni = uniBySlug.get(regSlug);
      const admittedSet = new Set<string>();
      const rawSlugs = s.admittedSlugs || [];
      const rawNames = s.admittedUniversities || [];
      const len = Math.max(rawSlugs.length, rawNames.length);
      for (let i = 0; i < len; i++) {
        const sl = resolveSlug(rawSlugs[i], rawNames[i]);
        if (sl) admittedSet.add(sl);
      }
      if (admittedSet.size < 2 || !admittedSet.has(regSlug)) continue;

      for (const other of admittedSet) {
        if (other === regSlug) continue;
        winsMap.set(regSlug, (winsMap.get(regSlug) || 0) + 1);
        lossesMap.set(other, (lossesMap.get(other) || 0) + 1);
        const otherUni = uniBySlug.get(other);
        recordEloMatch(
          eloMap,
          regSlug,
          other,
          regUni?.yieldRate ?? 50,
          otherUni?.yieldRate ?? 50,
          { winnerMajor: s.registeredMajor, winnerRegion: regUni?.region }
        );

        if (!rivalMap.has(regSlug)) rivalMap.set(regSlug, new Map());
        const r1 = rivalMap.get(regSlug)!.get(other) || { wins: 0, total: 0 };
        r1.wins++;
        r1.total++;
        rivalMap.get(regSlug)!.set(other, r1);

        if (!rivalMap.has(other)) rivalMap.set(other, new Map());
        const r2 = rivalMap.get(other)!.get(regSlug) || { wins: 0, total: 0 };
        r2.total++;
        rivalMap.get(other)!.set(regSlug, r2);
      }
    }

    const admCountMap = new Map<string, number>();
    for (const a of admissions) {
      const sl = resolveSlug(a.universitySlug, a.university);
      if (sl) admCountMap.set(sl, (admCountMap.get(sl) || 0) + 1);
    }

    const regionCounts: Record<string, number> = { ALL: universities.length };
    const countryCounts: Record<string, number> = {};
    for (const u of universities) {
      regionCounts[u.region] = (regionCounts[u.region] || 0) + 1;
      if (u.countryCode) {
        countryCounts[u.countryCode] = (countryCounts[u.countryCode] || 0) + 1;
      }
    }

    let rows: RankedUniversityRow[] = universities.map((u) => {
      const caWins = winsMap.get(u.slug) || 0;
      const caLosses = lossesMap.get(u.slug) || 0;
      const caTotal = caWins + caLosses;
      const caWinRate = caTotal > 0 ? Math.round((caWins / caTotal) * 100) : null;
      const admissionsCount = admCountMap.get(u.slug) || 0;

      // Opponent-strength-adjusted CrossAdmit Score (Elo performance model, synced 1:1 with /map)
      const rMap = rivalMap.get(u.slug);
      const preferenceScore = finalizeEloCrossAdmitScore(u.yieldRate, eloMap.get(u.slug));

      // Top rival with most H2H comparisons
      let topRival: RankedUniversityRow["topRival"];
      if (rMap && rMap.size > 0) {
        let bestSlug = "";
        let bestTotal = 0;
        let bestWins = 0;
        for (const [oSlug, st] of rMap.entries()) {
          if (st.total > bestTotal) {
            bestTotal = st.total;
            bestWins = st.wins;
            bestSlug = oSlug;
          }
        }
        const rivalUni = uniBySlug.get(bestSlug);
        if (rivalUni && bestTotal > 0) {
          topRival = {
            slug: rivalUni.slug,
            nameEn: rivalUni.name.en,
            nameKo: rivalUni.name.ko,
            region: rivalUni.region,
            total: bestTotal,
            winPct: Math.round((bestWins / bestTotal) * 100),
          };
        }
      }

      const wcTags = computeWorldCupTags(u);
      const usNews = US_NEWS_RANKINGS[u.slug];
      return {
        slug: u.slug,
        name: u.name,
        shortName: u.shortName,
        region: u.region,
        country: u.country,
        countryCode: u.countryCode,
        city: u.city,
        color: u.color,
        ...(u.type ? { type: u.type } : {}),
        ...(u.hasMedical ? { hasMedical: true } : {}),
        ...(u.studyInKorea?.englishTrack ? { englishTrack: true } : {}),
        ...(u.studyInKorea?.gksAvailable ? { gksAvailable: true } : {}),
        ...(u.studyInKorea?.tuitionSummary ? { tuitionSummary: u.studyInKorea.tuitionSummary } : {}),
        ...(wcTags.length > 0 ? { worldcupTags: wcTags } : {}),
        ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
        ...(u.coverPhotoUrl ? { coverPhotoUrl: u.coverPhotoUrl } : {}),
        yieldRate: u.yieldRate,
        caWins,
        caLosses,
        caTotal,
        caWinRate,
        admissionsCount,
        preferenceScore,
        ...(usNews?.global != null ? { usNewsGlobalRank: usNews.global } : {}),
        ...(usNews?.national != null ? { usNewsNationalRank: usNews.national } : {}),
        ...(usNews?.nationalType ? { usNewsNationalType: usNews.nationalType } : {}),
        ...(u.officialStats
          ? {
              officialStats: {
                ...(u.officialStats.year != null ? { year: u.officialStats.year } : {}),
                ...(u.officialStats.competitionRate != null ? { competitionRate: u.officialStats.competitionRate } : {}),
                ...(u.officialStats.acceptanceRate != null ? { acceptanceRate: u.officialStats.acceptanceRate } : {}),
                ...(u.officialStats.officialYieldRate != null ? { officialYieldRate: u.officialStats.officialYieldRate } : {}),
                ...(u.officialStats.totalStudents != null ? { totalStudents: u.officialStats.totalStudents } : {}),
                ...(u.officialStats.source ? { source: u.officialStats.source } : {}),
              },
            }
          : {}),
        ...(topRival ? { topRival } : {}),
      };
    });

    // Compute authoritative per-country rank across ALL 5,353 universities before region/search filtering
    const byCountry = new Map<string, RankedUniversityRow[]>();
    for (const r of rows) {
      const cc = r.countryCode || r.country || "OTHER";
      if (!byCountry.has(cc)) byCountry.set(cc, []);
      byCountry.get(cc)!.push(r);
    }
    for (const [cc, list] of byCountry.entries()) {
      list.sort((a, b) => {
        if (cc === "US") {
          const aNat = a.usNewsNationalType === "National" && a.usNewsNationalRank != null ? a.usNewsNationalRank : 99999;
          const bNat = b.usNewsNationalType === "National" && b.usNewsNationalRank != null ? b.usNewsNationalRank : 99999;
          if (aNat !== bNat) return aNat - bNat;
        }
        const aGlob = a.usNewsGlobalRank ?? 99999;
        const bGlob = b.usNewsGlobalRank ?? 99999;
        if (aGlob !== bGlob) return aGlob - bGlob;
        const aLac = a.usNewsNationalRank ?? 99999;
        const bLac = b.usNewsNationalRank ?? 99999;
        if (aLac !== bLac) return aLac - bLac;
        if (b.preferenceScore !== a.preferenceScore) return b.preferenceScore - a.preferenceScore;
        return b.caTotal - a.caTotal;
      });
      const totalInCountry = list.length;
      list.forEach((item, idx) => {
        item.countryRank = idx + 1;
        item.countryTotal = totalInCountry;
      });
    }

    if (region !== "ALL") {
      if (region === "EU") {
        rows = rows.filter((r) => r.region === "EU" || r.region === "UK");
      } else {
        rows = rows.filter((r) => r.region === region);
      }
    }

    if (q) {
      rows = rows.filter(
        (r) =>
          r.name.ko.toLowerCase().includes(q) ||
          r.name.en.toLowerCase().includes(q) ||
          r.shortName.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q) ||
          r.country.toLowerCase().includes(q)
      );
    }

    rows.sort((a, b) => {
      if (sort === "winrate") {
        const aQual = a.caTotal >= 5 ? 1 : 0;
        const bQual = b.caTotal >= 5 ? 1 : 0;
        if (bQual !== aQual) return bQual - aQual;
        const aWr = a.caWinRate ?? -1;
        const bWr = b.caWinRate ?? -1;
        if (bWr !== aWr) return bWr - aWr;
        return b.caTotal - a.caTotal;
      }
      if (sort === "samples") {
        const aVol = a.admissionsCount + a.caTotal;
        const bVol = b.admissionsCount + b.caTotal;
        if (bVol !== aVol) return bVol - aVol;
        return b.preferenceScore - a.preferenceScore;
      }
      if (sort === "usnews") {
        // When viewing US specifically, sort by US News National rank first; otherwise US News Global rank
        if (region === "US") {
          const aNat = a.usNewsNationalType === "National" && a.usNewsNationalRank != null ? a.usNewsNationalRank : 99999;
          const bNat = b.usNewsNationalType === "National" && b.usNewsNationalRank != null ? b.usNewsNationalRank : 99999;
          if (aNat !== bNat) return aNat - bNat;
        }
        const aGlob = a.usNewsGlobalRank ?? 99999;
        const bGlob = b.usNewsGlobalRank ?? 99999;
        if (aGlob !== bGlob) return aGlob - bGlob;
        const aNat2 = a.usNewsNationalRank ?? 99999;
        const bNat2 = b.usNewsNationalRank ?? 99999;
        if (aNat2 !== bNat2) return aNat2 - bNat2;
        if ((a.countryRank ?? 9999) !== (b.countryRank ?? 9999)) {
          return (a.countryRank ?? 9999) - (b.countryRank ?? 9999);
        }
        return b.preferenceScore - a.preferenceScore;
      }
      if (sort === "selectivity") {
        // Prefer schools with official acceptanceRate (lower is more selective) or competitionRate (higher is more selective)
        const scoreSel = (r: RankedUniversityRow) => {
          if (r.officialStats?.acceptanceRate != null) return 200 - r.officialStats.acceptanceRate;
          if (r.officialStats?.competitionRate != null) return 100 + Math.min(95, r.officialStats.competitionRate * 2.5);
          return r.yieldRate * 0.5;
        };
        return scoreSel(b) - scoreSel(a);
      }
      // Default: Cross-Admit Revealed Preference Score
      if (b.preferenceScore !== a.preferenceScore) return b.preferenceScore - a.preferenceScore;
      if (b.caTotal !== a.caTotal) return b.caTotal - a.caTotal;
      return b.admissionsCount - a.admissionsCount;
    });

    const totalCountries = new Set(universities.map((u) => u.countryCode || u.country)).size;

    const bodyJson = JSON.stringify({
      success: true,
      totalUniversities: universities.length,
      totalCountries,
      totalCrossAdmitRecords: subs.length,
      totalAdmissionsRecords: admissions.length,
      regionCounts,
      countryCounts,
      filteredCount: rows.length,
      rankings: rows,
    });
    const acceptEncoding = request.headers.get("accept-encoding") || "";
    if (bodyJson.length > 65536 && /\bgzip\b/i.test(acceptEncoding)) {
      const gz = zlib.gzipSync(bodyJson, { level: 6 });
      return new NextResponse(new Uint8Array(gz), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Encoding": "gzip",
          Vary: "Accept-Encoding",
          "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
        },
      });
    }

    return new NextResponse(bodyJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    console.error("[GET /api/rankings]", err);
    return NextResponse.json({ success: false, error: "Failed to build rankings" }, { status: 500 });
  }
}
