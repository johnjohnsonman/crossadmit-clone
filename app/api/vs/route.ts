import { NextResponse } from "next/server";
import { buildVsPairData } from "@/lib/vsData";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leftParam = searchParams.get("left") || "snu";
    const rightParam = searchParams.get("right") || "yonsei";
    const verifiedOnly = searchParams.get("verified") === "true";

    const payload = await buildVsPairData({
      leftParam,
      rightParam,
      verifiedOnly,
      includeLiveSupabase: true,
      maxSubmissions: 200,
    });

    if (!payload) {
      return NextResponse.json(
        { success: false, error: "One or both universities were not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /vs] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to build comparison" },
      { status: 500 }
    );
  }
}
