import { NextResponse } from "next/server";
import {
  buildAllComparisons,
  getUniversityBySlugOrName,
  type ComputedComparison,
} from "@/lib/dataStore";
import type { LocalizedText } from "@/lib/types";

export const dynamic = "force-dynamic";

export interface MultiVsSchoolLite {
  slug: string;
  name: LocalizedText;
  shortName: string;
  color: string;
  logoUrl?: string;
  city: string;
  country: string;
  countryCode?: string;
  yieldRate: number;
  acceptanceRate?: number;
}

export interface MultiVsCell {
  rowSlug: string;
  colSlug: string;
  winPct: number;
  losePct: number;
  totalAdmitted: number;
  isRealData: boolean;
  pairSlug: string;
}

export interface MultiVsRankRow {
  rank: number;
  slug: string;
  avgWinPct: number;
  wins: number;
  losses: number;
  ties: number;
  totalSampleSize: number;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawSlugs = (searchParams.get("slugs") || "snu,yonsei,korea,kaist")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    // Deduplicate and enforce 2..6 schools
    const uniqueSlugs: string[] = [];
    for (const s of rawSlugs) {
      if (!uniqueSlugs.includes(s)) uniqueSlugs.push(s);
      if (uniqueSlugs.length >= 6) break;
    }

    if (uniqueSlugs.length < 2) {
      return NextResponse.json(
        { success: false, error: "At least 2 universities are required." },
        { status: 400 }
      );
    }

    const resolved = uniqueSlugs
      .map((s) => getUniversityBySlugOrName(s))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));

    if (resolved.length < 2) {
      return NextResponse.json(
        { success: false, error: "Could not resolve requested universities." },
        { status: 404 }
      );
    }

    const schools: MultiVsSchoolLite[] = resolved.map((u) => ({
      slug: u.slug,
      name: u.name,
      shortName: u.shortName,
      color: u.color || "#18181B",
      logoUrl: u.logoUrl,
      city: u.city,
      country: u.country,
      countryCode: u.countryCode,
      yieldRate: u.yieldRate,
      acceptanceRate: u.officialStats?.acceptanceRate,
    }));

    // Build fast pair lookup map from precomputed cross-admit comparisons
    const allComps = buildAllComparisons(false);
    const compMap = new Map<string, ComputedComparison>();
    for (const c of allComps) {
      if (!c.slug1 || !c.slug2) continue;
      const key = `${c.slug1}__${c.slug2}`;
      const existing = compMap.get(key);
      if (!existing || c.totalAdmitted > existing.totalAdmitted) {
        compMap.set(key, c);
      }
    }

    const getCell = (a: MultiVsSchoolLite, b: MultiVsSchoolLite): MultiVsCell => {
      const direct = compMap.get(`${a.slug}__${b.slug}`);
      if (direct && direct.totalAdmitted > 0) {
        const winPct = Number(direct.percentage1.toFixed(1));
        return {
          rowSlug: a.slug,
          colSlug: b.slug,
          winPct,
          losePct: Number((100 - winPct).toFixed(1)),
          totalAdmitted: direct.totalAdmitted,
          isRealData: true,
          pairSlug: `${a.slug}-vs-${b.slug}`,
        };
      }
      const reverse = compMap.get(`${b.slug}__${a.slug}`);
      if (reverse && reverse.totalAdmitted > 0) {
        const winPct = Number(reverse.percentage2.toFixed(1));
        return {
          rowSlug: a.slug,
          colSlug: b.slug,
          winPct,
          losePct: Number((100 - winPct).toFixed(1)),
          totalAdmitted: reverse.totalAdmitted,
          isRealData: true,
          pairSlug: `${a.slug}-vs-${b.slug}`,
        };
      }

      // Bradley-Terry yield fallback when direct pair has 0 recorded dual admits
      const diff = (a.yieldRate - b.yieldRate) / 9;
      const est = Math.min(92, Math.max(8, Math.round((1 / (1 + Math.exp(-diff))) * 1000) / 10));
      return {
        rowSlug: a.slug,
        colSlug: b.slug,
        winPct: est,
        losePct: Number((100 - est).toFixed(1)),
        totalAdmitted: 0,
        isRealData: false,
        pairSlug: `${a.slug}-vs-${b.slug}`,
      };
    };

    const matrix: Record<string, Record<string, MultiVsCell>> = {};
    const rankRaw: Array<Omit<MultiVsRankRow, "rank">> = [];
    let totalPairSamples = 0;

    for (let i = 0; i < schools.length; i++) {
      const a = schools[i];
      matrix[a.slug] = {};
      let sumPct = 0;
      let wins = 0;
      let losses = 0;
      let ties = 0;
      let sampleSum = 0;

      for (let j = 0; j < schools.length; j++) {
        if (i === j) continue;
        const b = schools[j];
        const cell = getCell(a, b);
        matrix[a.slug][b.slug] = cell;
        sumPct += cell.winPct;
        sampleSum += cell.totalAdmitted;
        if (i < j) totalPairSamples += cell.totalAdmitted;

        if (cell.winPct > 50.5) wins++;
        else if (cell.winPct < 49.5) losses++;
        else ties++;
      }

      const opponents = Math.max(1, schools.length - 1);
      rankRaw.push({
        slug: a.slug,
        avgWinPct: Number((sumPct / opponents).toFixed(1)),
        wins,
        losses,
        ties,
        totalSampleSize: sampleSum,
      });
    }

    rankRaw.sort((a, b) => {
      if (b.avgWinPct !== a.avgWinPct) return b.avgWinPct - a.avgWinPct;
      return b.totalSampleSize - a.totalSampleSize;
    });

    const ranking: MultiVsRankRow[] = rankRaw.map((r, idx) => ({
      rank: idx + 1,
      ...r,
    }));

    return NextResponse.json(
      {
        success: true,
        count: schools.length,
        totalPairSamples,
        schools,
        ranking,
        matrix,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("[API /vs/multi] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to build multi-school comparison." },
      { status: 500 }
    );
  }
}
