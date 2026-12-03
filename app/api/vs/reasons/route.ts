import { NextResponse } from "next/server";
import {
  getUniversityOrTrackBySlugOrName,
  buildAllComparisons,
} from "@/lib/dataStore";
import {
  buildAllReasonsForSide,
  queryPaginatedReasons,
} from "@/lib/vsReasons";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leftParam = searchParams.get("left") || "snu";
    const rightParam = searchParams.get("right") || "yonsei";
    const sideParam = (searchParams.get("side") || "left").toLowerCase();
    const verifiedOnly = searchParams.get("verified") === "true";
    const scope = (searchParams.get("scope") || "all") as "all" | "direct";
    const tag = searchParams.get("tag") || "";
    const q = searchParams.get("q") || "";
    const sort = (searchParams.get("sort") || "recommended") as
      | "recommended"
      | "newest"
      | "detailed";
    const page = Number(searchParams.get("page") || "1") || 1;
    const limit = Number(searchParams.get("limit") || "10") || 10;

    const leftUni = getUniversityOrTrackBySlugOrName(leftParam);
    const rightUni = getUniversityOrTrackBySlugOrName(rightParam);

    if (!leftUni || !rightUni) {
      return NextResponse.json(
        { success: false, error: "University not found" },
        { status: 404 }
      );
    }

    const comparisons = buildAllComparisons(verifiedOnly);
    const curated = comparisons.find(
      (c) =>
        (c.slug1 === leftUni.slug && c.slug2 === rightUni.slug) ||
        (c.slug1 === rightUni.slug && c.slug2 === leftUni.slug)
    );

    const flipped = curated
      ? curated.slug1 === rightUni.slug && curated.slug2 === leftUni.slug
      : false;
    const curatedLeft = curated
      ? flipped
        ? curated.reasonsRight || []
        : curated.reasonsLeft || []
      : [];
    const curatedRight = curated
      ? flipped
        ? curated.reasonsLeft || []
        : curated.reasonsRight || []
      : [];

    const sideKey = sideParam === "right" ? "RIGHT" : "LEFT";
    const dataset = buildAllReasonsForSide({
      leftUni,
      rightUni,
      sideKey,
      verifiedOnly,
      curatedRaw: sideKey === "LEFT" ? curatedLeft : curatedRight,
    });

    const result = queryPaginatedReasons(dataset, {
      scope,
      tag,
      q,
      sort,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      side: sideKey === "LEFT" ? "left" : "right",
      university: sideKey === "LEFT" ? leftUni.slug : rightUni.slug,
      ...result,
    });
  } catch (err) {
    console.error("[GET /api/vs/reasons] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load reasons" },
      { status: 500 }
    );
  }
}
