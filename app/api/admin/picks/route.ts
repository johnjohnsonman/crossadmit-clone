import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getPopularDbPicks, savePopularDbPicks } from "@/lib/dbEngageStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "add" | "remove" | "update";
      recordId?: string;
      rank?: number;
      badge?: string;
      note?: string;
    };

    const rawId = String(body.recordId || "").trim();
    const recordId = rawId.replace(/^https?:\/\/[^/]+\/admissions\//i, "").split(/[?#]/)[0].trim();
    if (!recordId) {
      return NextResponse.json({ success: false, error: "recordId required" }, { status: 400 });
    }

    const current = await getPopularDbPicks(true);

    if (body.action === "remove") {
      const next = current.filter((p) => p.recordId !== recordId);
      const saved = await savePopularDbPicks(next);
      return NextResponse.json({ success: true, picks: saved });
    }

    const existing = current.find((p) => p.recordId === recordId);
    const nextRank =
      typeof body.rank === "number" && Number.isFinite(body.rank)
        ? Math.max(1, Math.min(999, Math.floor(body.rank)))
        : existing?.rank ?? Math.max(1, current.length + 1);

    const updatedItem = {
      recordId,
      rank: nextRank,
      badge: String(body.badge ?? existing?.badge ?? "인기 추천").trim().slice(0, 32),
      note: String(body.note ?? existing?.note ?? "").trim().slice(0, 120),
      pickedAt: existing?.pickedAt || new Date().toISOString(),
    };

    const next = [...current.filter((p) => p.recordId !== recordId), updatedItem];
    const saved = await savePopularDbPicks(next);
    return NextResponse.json({ success: true, picks: saved });
  } catch (err) {
    console.error("[POST /api/admin/picks]", err);
    return NextResponse.json({ success: false, error: "Failed to update picks" }, { status: 500 });
  }
}
