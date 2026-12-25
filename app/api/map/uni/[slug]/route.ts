import { NextResponse } from "next/server";
import { getMapUniDetail, getMapUniSummary } from "@/lib/mapStore";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug || "").trim().toLowerCase();
  if (!cleanSlug) {
    return NextResponse.json({ success: false, error: "Missing slug" }, { status: 400 });
  }

  const summary = getMapUniSummary(cleanSlug);
  const detail = getMapUniDetail(cleanSlug);

  if (!summary || !detail) {
    return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
  }

  return NextResponse.json(
    { success: true, summary, detail },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
