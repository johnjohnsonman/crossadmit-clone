import { NextResponse } from "next/server";
import {
  getLeanUniversityBySlugOrName,
  buildLeanComparisonsForUniversity,
  getLeanUniversityDbCount,
} from "@/lib/fastUnivStore";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const university = getLeanUniversityBySlugOrName(slug);
    if (!university) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    const comparisons = buildLeanComparisonsForUniversity(university);
    const rawCount = getLeanUniversityDbCount(university.slug);

    return NextResponse.json(
      {
        success: true,
        university,
        comparisons,
        admissions: [],
        rawCount,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("[API /universities/[slug]] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to load university" }, { status: 500 });
  }
}
