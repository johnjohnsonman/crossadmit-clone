import { NextResponse } from "next/server";
import { getMapSummaryBundle } from "@/lib/mapStore";

export async function GET() {
  const bundle = getMapSummaryBundle();
  return NextResponse.json(bundle, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
