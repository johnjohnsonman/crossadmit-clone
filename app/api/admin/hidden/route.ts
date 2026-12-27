import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getHiddenRecordIds, saveHiddenRecordIds } from "@/lib/dbEngageStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "hide" | "unhide";
      recordId?: string;
    };
    const rawId = String(body.recordId || "").trim();
    const recordId = rawId.replace(/^https?:\/\/[^/]+\/admissions\//i, "").split(/[?#]/)[0].trim();
    if (!recordId) {
      return NextResponse.json({ success: false, error: "recordId required" }, { status: 400 });
    }

    const current = await getHiddenRecordIds(true);
    if (body.action === "unhide") {
      current.delete(recordId);
    } else {
      current.add(recordId);
    }
    const saved = await saveHiddenRecordIds(Array.from(current));
    return NextResponse.json({ success: true, hiddenIds: saved });
  } catch (err) {
    console.error("[POST /api/admin/hidden]", err);
    return NextResponse.json({ success: false, error: "Failed to update hidden list" }, { status: 500 });
  }
}
