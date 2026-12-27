import { NextResponse } from "next/server";
import { getConnectMentorById, queryConnectMentors } from "@/lib/connectStore";
import { sanitizePublicMentor } from "@/lib/connectTypes";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const mentor = await getConnectMentorById(decodeURIComponent(id));
    if (!mentor) {
      return NextResponse.json({ success: false, error: "Mentor not found" }, { status: 404 });
    }

    const relatedFeed = await queryConnectMentors({
      school: mentor.primarySchool.slug || undefined,
      region: mentor.primarySchool.slug ? "all" : mentor.primarySchool.countryCode === "KR" ? "KR" : "INTL",
      limit: 6,
    });
    const related = relatedFeed.mentors.filter((m) => m.id !== mentor.id).slice(0, 4);

    return NextResponse.json(
      {
        success: true,
        mentor: sanitizePublicMentor(mentor),
        related,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=15, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/connect/[id]]", err);
    return NextResponse.json({ success: false, error: "Failed to load mentor" }, { status: 500 });
  }
}
