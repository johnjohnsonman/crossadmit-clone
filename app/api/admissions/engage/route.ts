import { NextResponse } from "next/server";
import { getDbEngageIndex, getPopularDbPicks } from "@/lib/dbEngageStore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [idx, picks] = await Promise.all([
      getDbEngageIndex(false),
      getPopularDbPicks(false),
    ]);

    return NextResponse.json(
      {
        success: true,
        counts: idx.counts || {},
        popularPicks: picks,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/admissions/engage]", err);
    return NextResponse.json({ success: true, counts: {}, popularPicks: [] });
  }
}
