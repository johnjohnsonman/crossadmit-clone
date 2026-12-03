import { NextResponse } from "next/server";
import { getCuratedMatchups, saveCuratedMatchups } from "@/lib/dataStore";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action, side, text, user, also, verified, commentId, tags } = body;

    const list = getCuratedMatchups();
    const matchup = list.find((m) => m.id === id);
    if (!matchup) {
      return NextResponse.json({ success: false, error: "Matchup not found" }, { status: 404 });
    }

    if (action === "like" && commentId) {
      const arr = side === "left" ? matchup.reasonsLeft : matchup.reasonsRight;
      const target = arr.find((c) => c.id === commentId);
      if (target) target.likes += 1;
      saveCuratedMatchups(list);
      return NextResponse.json({ success: true, matchup });
    }

    const cleanText = String(text || "").trim().slice(0, 300);
    if (!cleanText) {
      return NextResponse.json({ success: false, error: "Text is required" }, { status: 400 });
    }

    const item = {
      id: `r-${Date.now()}`,
      user: String(user || "admit_27").trim().slice(0, 24),
      verified: Boolean(verified),
      also: String(also || (side === "left" ? matchup.rightName : matchup.leftName)).slice(0, 60),
      text: cleanText,
      likes: 1,
      tags: Array.isArray(tags) && tags.length > 0 ? tags.slice(0, 3) : ["선택 사유"],
    };

    if (side === "left") matchup.reasonsLeft.unshift(item);
    else matchup.reasonsRight.unshift(item);

    saveCuratedMatchups(list);
    return NextResponse.json({ success: true, matchup, comment: item });
  } catch (error) {
    console.error("[API /crossadmit/[id]/comment] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to save comment" }, { status: 500 });
  }
}
