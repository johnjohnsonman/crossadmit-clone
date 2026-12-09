import { NextResponse } from "next/server";
import { buildUniversityVideosCatalog } from "@/lib/videosCatalog";

export async function GET() {
  const { videos } = buildUniversityVideosCatalog();
  return NextResponse.json(
    { success: true, total: videos.length, videos },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=600",
      },
    }
  );
}
